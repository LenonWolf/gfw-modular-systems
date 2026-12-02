import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { authorizedAccount } from "@/lib/server/session";
import { AppError, Errores } from "@/lib/errors";
import { idAdminSchema } from "@/lib/validation/administradores";
import { puedeGestionarRol } from "@/lib/admin-roles";
import { emitirInvitacion } from "@/lib/server/invitacion";
import {
  conRespuestaSeguraAdmin,
  puedeGestionarAdmins,
  verificarLimiteAdmin,
  verificarOrigenAdmin,
} from "../../route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COOLDOWN_REENVIO_MS = 60_000;

export const POST = conRespuestaSeguraAdmin(
  async (req: Request, context: { params: Promise<{ id: string }> }) => {
    verificarOrigenAdmin(req);

    const account = await authorizedAccount();
    if (!account) throw Errores.noAutenticado();
    if (!puedeGestionarAdmins(account.rolAdmin)) throw Errores.prohibido();

    await verificarLimiteAdmin(req, account.idAdmin, "actualizar_admin");

    const { id } = await context.params;
    const parsedId = idAdminSchema.safeParse(id);
    if (!parsedId.success) throw new AppError(400, "Identificador inválido");
    if (parsedId.data === account.idAdmin) {
      throw new AppError(403, "No puedes reenviar una invitación a tu propia cuenta.");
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
        cuentaActivada: true,
      },
    });

    if (!objetivo) throw Errores.noEncontrado();
    if (objetivo.esEncargado) {
      throw new AppError(403, "No se puede reenviar una invitación al encargado titular.");
    }
    if (!puedeGestionarRol(account.rolAdmin, objetivo.rolAdmin)) {
      throw Errores.prohibido();
    }
    if (objetivo.cuentaActivada) {
      throw new AppError(409, "La cuenta ya está activada.");
    }

    const ultimaInvitacion = await prisma.invitacionAdmin.findFirst({
      where: { idAdmin: objetivo.idAdmin },
      orderBy: { creadoEn: "desc" },
      select: { creadoEn: true },
    });
    if (
      ultimaInvitacion &&
      Date.now() - ultimaInvitacion.creadoEn.getTime() < COOLDOWN_REENVIO_MS
    ) {
      throw new AppError(429, "Espera 60 segundos antes de reenviar la invitación.");
    }

    await emitirInvitacion({
      idAdmin: objetivo.idAdmin,
      idEmp: account.empresa.idEmp,
      nombreAdmin: objetivo.nombreAdmin,
      correoAdmin: objetivo.correoAdmin,
      razonSocial: account.empresa.razonSocial,
      idActor: account.idAdmin,
      accionBitacora: "INVITACION_REENVIADA",
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  },
);
