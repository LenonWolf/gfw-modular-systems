import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { authorizedAccount } from "@/lib/server/session";
import { registrarBitacora } from "@/lib/audit";
import { AppError, Errores } from "@/lib/errors";
import {
  actualizarAdministradorSchema,
  idAdminSchema,
} from "@/lib/validation/administradores";
import {
  conRespuestaSeguraAdmin,
  leerJsonAdmin,
  puedeGestionarAdmins,
  verificarLimiteAdmin,
  verificarOrigenAdmin,
} from "../route";
import { puedeGestionarRol } from "@/lib/admin-roles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const PATCH = conRespuestaSeguraAdmin(
  async (req: Request, context: { params: Promise<{ id: string }> }) => {
    verificarOrigenAdmin(req);

    const account = await authorizedAccount();
    if (!account) throw Errores.noAutenticado();
    if (!puedeGestionarAdmins(account.rolAdmin)) throw Errores.prohibido();

    await verificarLimiteAdmin(req, account.idAdmin, "actualizar_admin");

    const { id } = await context.params;
    const parsedId = idAdminSchema.safeParse(id);
    if (!parsedId.success) {
      throw new AppError(400, "Identificador inválido");
    }

    if (parsedId.data === account.idAdmin) {
      throw new AppError(403, "No puedes modificar tu propia cuenta.");
    }

    const rawBody = await leerJsonAdmin(req);
    const operacion = actualizarAdministradorSchema.parse(rawBody);
    if (
      operacion.accion === "cambiar_rol" &&
      !puedeGestionarRol(account.rolAdmin, operacion.rolAdmin)
    ) {
      throw Errores.prohibido();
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
        intentosFallidos: true,
        bloqueadoHasta: true,
      },
    });

    if (!objetivo) {
      throw Errores.noEncontrado();
    }

    if (objetivo.esEncargado) {
      throw new AppError(
        403,
        "No se puede modificar al encargado titular de la empresa.",
      );
    }
    if (!puedeGestionarRol(account.rolAdmin, objetivo.rolAdmin)) {
      throw Errores.prohibido();
    }

    const actualizado = await prisma.$transaction(async (tx) => {
      if (operacion.accion === "cambiar_rol") {
        const admin = await tx.administrador.update({
          where: { idAdmin: objetivo.idAdmin },
          data: {
            rolAdmin: operacion.rolAdmin,
          },
          select: {
            idAdmin: true,
            nombreAdmin: true,
            correoAdmin: true,
            rolAdmin: true,
            esEncargado: true,
            intentosFallidos: true,
            bloqueadoHasta: true,
          },
        });

        await registrarBitacora(
          {
            idEmp: account.empresa.idEmp,
            idAdmin: account.idAdmin,
            accion: "CAMBIO_ROL_ADMIN",
            entidad: "Administrador",
            detalle: {
              idAdminModificado: objetivo.idAdmin,
              rolAnterior: objetivo.rolAdmin,
              rolNuevo: operacion.rolAdmin,
            },
          },
          tx,
        );

        return admin;
      }

      const admin = await tx.administrador.update({
        where: { idAdmin: objetivo.idAdmin },
        data: {
          intentosFallidos: 0,
          bloqueadoHasta: null,
        },
        select: {
          idAdmin: true,
          nombreAdmin: true,
          correoAdmin: true,
          rolAdmin: true,
          esEncargado: true,
          intentosFallidos: true,
          bloqueadoHasta: true,
        },
      });

      await registrarBitacora(
        {
          idEmp: account.empresa.idEmp,
          idAdmin: account.idAdmin,
          accion: "DESBLOQUEO_ADMIN",
          entidad: "Administrador",
          detalle: {
            idAdminDesbloqueado: objetivo.idAdmin,
            rolAdmin: objetivo.rolAdmin,
          },
        },
        tx,
      );

      return admin;
    });

    return NextResponse.json({ administrador: actualizado }, { status: 200 });
  },
);

export const DELETE = conRespuestaSeguraAdmin(
  async (req: Request, context: { params: Promise<{ id: string }> }) => {
    verificarOrigenAdmin(req);

    const account = await authorizedAccount();
    if (!account) throw Errores.noAutenticado();
    if (!puedeGestionarAdmins(account.rolAdmin)) throw Errores.prohibido();

    await verificarLimiteAdmin(req, account.idAdmin, "eliminar_admin");

    const { id } = await context.params;
    const parsedId = idAdminSchema.safeParse(id);
    if (!parsedId.success) {
      throw new AppError(400, "Identificador inválido");
    }

    if (parsedId.data === account.idAdmin) {
      throw new AppError(403, "No puedes eliminar tu propia cuenta.");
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
    if (!puedeGestionarRol(account.rolAdmin, objetivo.rolAdmin)) {
      throw Errores.prohibido();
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

    return NextResponse.json({ ok: true, idAdmin: objetivo.idAdmin }, { status: 200 });
  },
);
