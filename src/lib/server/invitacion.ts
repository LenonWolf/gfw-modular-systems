import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import prisma from "@/lib/prisma";
import { AppError } from "@/lib/errors";
import { comparable } from "@/lib/contracts/onboarding";
import { VIGENCIA_INVITACION_HORAS } from "@/lib/contracts/invitacion";
import { SOPORTE_CORREO } from "@/lib/site-info";
import { hashPassword } from "@/lib/password";
import { registrarBitacora } from "@/lib/audit";
import { enviarCorreo } from "./mailer";
import {
  escapeHtml,
  renderBotonPrincipal,
  renderCorreoHtml,
} from "./email-templates";
import { generarToken, hashToken } from "./recovery-crypto";

const SELECCION_INVITACION = {
  idInv: true,
  idAdmin: true,
  expiraEn: true,
  usadoEn: true,
  administrador: {
    select: {
      idAdmin: true,
      idEmp: true,
      nombreAdmin: true,
      correoAdmin: true,
      cuentaActivada: true,
      empresa: {
        select: {
          razonSocial: true,
          estatusEmp: true,
        },
      },
    },
  },
} satisfies Prisma.InvitacionAdminSelect;

type ClienteInvitaciones = Pick<PrismaClient, "invitacionAdmin">;
type InvitacionEncontrada = Prisma.InvitacionAdminGetPayload<{
  select: typeof SELECCION_INVITACION;
}>;

function esValida(inv: InvitacionEncontrada | null, ahora = new Date()): inv is InvitacionEncontrada {
  return Boolean(
    inv &&
      !inv.usadoEn &&
      inv.expiraEn > ahora &&
      inv.administrador.cuentaActivada === false &&
      inv.administrador.empresa.estatusEmp === "ACTIVO",
  );
}

async function buscarInvitacion(
  cliente: ClienteInvitaciones,
  token: string,
): Promise<InvitacionEncontrada | null> {
  return cliente.invitacionAdmin.findUnique({
    where: { tokenHash: hashToken(token) },
    select: SELECCION_INVITACION,
  });
}

export async function emitirInvitacion({
  idAdmin,
  idEmp,
  nombreAdmin,
  correoAdmin,
  razonSocial,
  idActor,
  accionBitacora,
}: {
  idAdmin: string;
  idEmp: string;
  nombreAdmin: string;
  correoAdmin: string;
  razonSocial: string;
  idActor: string;
  accionBitacora: "INVITACION_ENVIADA" | "INVITACION_REENVIADA";
}): Promise<void> {
  const ahora = new Date();
  const token = generarToken();
  const fechaExpiracion = new Date(
    ahora.getTime() + VIGENCIA_INVITACION_HORAS * 60 * 60 * 1000,
  );

  await prisma.$transaction(async (tx) => {
    await tx.invitacionAdmin.updateMany({
      where: { idAdmin, usadoEn: null },
      data: { usadoEn: ahora },
    });
    await tx.invitacionAdmin.create({
      data: {
        idAdmin,
        tokenHash: hashToken(token),
        expiraEn: fechaExpiracion,
      },
    });
    await registrarBitacora({
      idEmp,
      idAdmin: idActor,
      accion: accionBitacora,
      entidad: "Administrador",
    }, tx);
  });

  const baseUrl = process.env.NEXTAUTH_URL;
  if (!baseUrl) throw new Error("NEXTAUTH_URL no está configurado");
  const enlace = new URL("/activar-cuenta", baseUrl);
  enlace.searchParams.set("token", token);

  await enviarCorreo({
    para: correoAdmin,
    desde: process.env.MAIL_FROM_INVITACION,
    asunto: "Activa tu cuenta de SCRE by GFW",
    texto:
      `Hola ${nombreAdmin},\n\n` +
      `Te invitaron a activar tu cuenta para ${razonSocial} en SCRE by GFW.\n\n` +
      `Actívala aquí: ${enlace.toString()}\n\n` +
      `El enlace vence en ${VIGENCIA_INVITACION_HORAS} horas. ` +
      `Si no esperabas esta invitación, contacta a soporte: ${SOPORTE_CORREO}.`,
    html: renderCorreoHtml({
      titulo: "Activa tu cuenta",
      contenidoHtml:
        `<p>Hola ${escapeHtml(nombreAdmin)},</p>` +
        `<p>Te invitaron a activar tu cuenta para ${escapeHtml(razonSocial)} en SCRE by GFW.</p>` +
        renderBotonPrincipal({
          texto: "Activa tu cuenta",
          url: enlace.toString(),
        }) +
        `<p>El enlace vence en ${VIGENCIA_INVITACION_HORAS} horas. ` +
        `Si no esperabas esta invitación, contacta a soporte: ` +
        `<a href="mailto:${escapeHtml(SOPORTE_CORREO)}" style="color:#315c48;">${escapeHtml(SOPORTE_CORREO)}</a>.</p>`,
      notaPie: "Esta invitación es personal y solo puede utilizarse una vez.",
    }),
  });
}

export async function verificarTokenInvitacion(
  token: string,
): Promise<
  | { valido: true; nombreAdmin: string; empresa: string }
  | { valido: false }
> {
  if (!token || token.length > 256) return { valido: false };
  const invitacion = await buscarInvitacion(prisma, token);
  if (!esValida(invitacion)) return { valido: false };
  return {
    valido: true,
    nombreAdmin: invitacion.administrador.nombreAdmin,
    empresa: invitacion.administrador.empresa.razonSocial,
  };
}

export async function activarCuenta(
  token: string,
  nuevaContrasenia: string,
): Promise<void> {
  if (!token || token.length > 256) {
    throw new AppError(400, "La invitación no es válida o expiró.");
  }
  const invitacion = await buscarInvitacion(prisma, token);
  if (!esValida(invitacion)) {
    throw new AppError(400, "La invitación no es válida o expiró.");
  }

  if (
    [invitacion.administrador.nombreAdmin, invitacion.administrador.correoAdmin]
      .some((valor) => comparable(valor) === comparable(nuevaContrasenia))
  ) {
    throw new AppError(
      400,
      "La contraseña no puede coincidir con el nombre o correo de la cuenta.",
    );
  }

  const contraseniaHash = await hashPassword(nuevaContrasenia);
  const ahora = new Date();

  await prisma.$transaction(async (tx) => {
    const invitacionActual = await tx.invitacionAdmin.findUnique({
      where: { idInv: invitacion.idInv },
      select: SELECCION_INVITACION,
    });
    if (!esValida(invitacionActual, ahora)) {
      throw new AppError(400, "La invitación no es válida o expiró.");
    }

    const consumida = await tx.invitacionAdmin.updateMany({
      where: {
        idInv: invitacionActual.idInv,
        usadoEn: null,
        expiraEn: { gt: ahora },
      },
      data: { usadoEn: ahora },
    });
    if (consumida.count !== 1) {
      throw new AppError(400, "La invitación no es válida o expiró.");
    }

    await tx.administrador.update({
      where: { idAdmin: invitacionActual.administrador.idAdmin },
      data: {
        contraseniaAdmin: contraseniaHash,
        cuentaActivada: true,
        intentosFallidos: 0,
        bloqueadoHasta: null,
        credencialesActualizadasEn: ahora,
      },
    });
    await registrarBitacora({
      idEmp: invitacionActual.administrador.idEmp,
      idAdmin: invitacionActual.administrador.idAdmin,
      accion: "CUENTA_ACTIVADA",
      entidad: "Administrador",
    }, tx);
  });
}
