import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { authorizedAccount } from "@/lib/server/session";
import { registrarBitacora } from "@/lib/audit";
import { AppError, Errores, conManejoErrores } from "@/lib/errors";
import { idAdminSchema } from "@/lib/validation/administradores";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

function puedeGestionarAdmins(rol: string) {
  return rol === "ADMIN_EMPRESA" || rol === "SUPERADMIN";
}

export const DELETE = conManejoErrores(
  async (_req: Request, context: { params: Promise<{ id: string }> }) => {
    const account = await authorizedAccount();
    if (!account) throw Errores.noAutenticado();
    if (!puedeGestionarAdmins(account.rolAdmin)) throw Errores.prohibido();

    const { id } = await context.params;
    const parsedId = idAdminSchema.safeParse(id);
    if (!parsedId.success) {
      throw new AppError(400, "Identificador inválido");
    }

    if (parsedId.data === account.idAdmin) {
      throw new AppError(400, "No puedes eliminar tu propia cuenta.");
    }

    const objetivo = await prisma.administrador.findFirst({
      where: {
        idAdmin: parsedId.data,
        idEmp: account.empresa.idEmp,
      },
      select: {
        idAdmin: true,
        nombreAdmin: true,
        correoAdmin: true,
        rolAdmin: true,
        esEncargado: true,
      },
    });

    if (!objetivo) {
      throw Errores.noEncontrado();
    }

    if (objetivo.esEncargado) {
      throw new AppError(
        403,
        "No se puede eliminar al encargado titular de la empresa.",
      );
    }

    try {
      await prisma.$transaction(async (tx) => {
        await tx.administrador.delete({
          where: { idAdmin: objetivo.idAdmin },
        });

        await registrarBitacora(
          {
            idEmp: account.empresa.idEmp,
            idAdmin: account.idAdmin,
            accion: "ELIMINACION_ADMIN",
            entidad: "Administrador",
            detalle: {
              idAdminEliminado: objetivo.idAdmin,
              correoAdmin: objetivo.correoAdmin,
              rolAdmin: objetivo.rolAdmin,
            },
          },
          tx,
        );
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2003"
      ) {
        throw new AppError(
          409,
          "No se puede eliminar esta cuenta porque tiene registros asociados en la bitácora.",
        );
      }
      throw error;
    }

    return NextResponse.json(
      { ok: true, idAdmin: objetivo.idAdmin },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  },
);
