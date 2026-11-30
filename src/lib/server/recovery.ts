import "server-only";
import prisma from "@/lib/prisma";
import { registrarBitacora } from "@/lib/audit";
import { hashPassword, verifyPassword } from "@/lib/password";
import { comparable } from "@/lib/contracts/onboarding";
import { VIGENCIA_CODIGO_MINUTOS } from "@/lib/contracts/password-recovery";
import { SOPORTE_CORREO } from "@/lib/site-info";
import { enviarCorreo } from "./mailer";
import {
  escapeHtml,
  renderCajaCodigo,
  renderCorreoHtml,
} from "./email-templates";
import {
  generarCodigo,
  generarIdFlujo,
  generarToken,
  hashCodigo,
  hashToken,
  iguales,
} from "./recovery-crypto";

export const MAX_INTENTOS_CODIGO = 5;
export const MAX_SOLICITUDES_POR_HORA = 3;
const VIGENCIA_CODIGO_MS = VIGENCIA_CODIGO_MINUTOS * 60_000;
const VIGENCIA_TOKEN_MS = 10 * 60_000;
const ESPERA_REENVIO_MS = 60_000;
const HORA_MS = 60 * 60_000;
// la respuesta tarda lo mismo exista o no la cuenta (en pruebas no se espera)
const DURACION_MINIMA_MS = process.env.NODE_ENV === "test" ? 0 : 1200;

async function pausaMinima(inicio: number) {
  const resto = DURACION_MINIMA_MS - (Date.now() - inicio);
  if (resto > 0) await new Promise((resolver) => setTimeout(resolver, resto));
}

type AdminRecuperable = { idAdmin: string; idEmp: string; correoAdmin: string };

// devuelve false si no se emitio codigo por espera o por limite, sin que el llamador lo muestre
async function emitirCodigo(admin: AdminRecuperable, idFlujo: string): Promise<boolean> {
  const ahora = Date.now();
  const [ultimo, recientes] = await Promise.all([
    prisma.recuperacionContrasenia.findFirst({
      where: { idAdmin: admin.idAdmin },
      orderBy: { creadoEn: "desc" },
      select: { ultimoEnvio: true },
    }),
    prisma.recuperacionContrasenia.count({
      where: { idAdmin: admin.idAdmin, creadoEn: { gt: new Date(ahora - HORA_MS) } },
    }),
  ]);
  if (ultimo && ahora - ultimo.ultimoEnvio.getTime() < ESPERA_REENVIO_MS) return false;
  if (recientes >= MAX_SOLICITUDES_POR_HORA) return false;

  const codigo = generarCodigo();
  // un codigo nuevo invalida los anteriores
  await prisma.$transaction([
    prisma.recuperacionContrasenia.updateMany({
      where: { idAdmin: admin.idAdmin, usadoEn: null },
      data: { usadoEn: new Date(ahora) },
    }),
    prisma.recuperacionContrasenia.create({
      data: {
        idAdmin: admin.idAdmin,
        idFlujo,
        codigoHash: hashCodigo(idFlujo, codigo),
        expiraEn: new Date(ahora + VIGENCIA_CODIGO_MS),
      },
    }),
  ]);

  // la bitacora nunca lleva el codigo, el token ni el correo
  await registrarBitacora({
    idEmp: admin.idEmp,
    idAdmin: admin.idAdmin,
    accion: "SOLICITUD_RECUPERACION",
    entidad: "Administrador",
  });

  try {
    await enviarCorreo({
      para: admin.correoAdmin,
      asunto: "Tu código de verificación de GFW Modular Systems",
      texto:
        `Tu código de verificación es ${codigo}.\n\n` +
        `Vence en ${VIGENCIA_CODIGO_MINUTOS} minutos y solo sirve una vez.\n` +
        "Si no lo solicitaste, ignora este correo: tu contraseña no cambiará.\n" +
        "GFW Modular Systems nunca te pedirá tu contraseña ni este código por otro medio.",
      html: renderCorreoHtml({
        titulo: "Tu código de verificación",
        contenidoHtml:
          `<p style="margin:0 0 8px;">Tu código de verificación es:</p>` +
          renderCajaCodigo(codigo) +
          `<p>Vence en ${VIGENCIA_CODIGO_MINUTOS} minutos y solo sirve una vez.</p>`,
        notaPie:
          "Si no lo solicitaste, ignora este correo: tu contraseña no cambiará. GFW Modular Systems nunca te pedirá tu contraseña ni este código por otro medio.",
      }),
    });
  } catch {
    // la respuesta al usuario sigue siendo la misma; el fallo ya quedo registrado sin datos
  }
  return true;
}

// la respuesta es la misma exista o no la cuenta, este limitado o no
export async function solicitarRecuperacion(opciones: {
  correo: string;
  permitidoPorIp: boolean;
  idFlujoPrevio?: string;
}): Promise<{ idFlujo: string }> {
  const inicio = Date.now();
  let idFlujo = generarIdFlujo();

  if (opciones.permitidoPorIp) {
    const admin = await prisma.administrador.findUnique({
      where: { correoAdmin: opciones.correo },
      select: { idAdmin: true, idEmp: true, correoAdmin: true, empresa: { select: { estatusEmp: true } } },
    });
    if (admin && admin.empresa.estatusEmp === "ACTIVO") {
      const emitido = await emitirCodigo(admin, idFlujo);
      // si no se emitio un codigo nuevo, se conserva el flujo que el usuario ya tenia
      if (!emitido && opciones.idFlujoPrevio) idFlujo = opciones.idFlujoPrevio;
    }
  }

  await pausaMinima(inicio);
  return { idFlujo };
}

export type ResultadoVerificacion =
  | { ok: true; token: string }
  | { ok: false; agotado: boolean };


// registra un intento fallido de codigo sin guardar el codigo ni el flujo
// si la bitacora falla, el intento igual se rechaza (fail-safe)
async function registrarIntentoCodigo(
  registro: { idAdmin: string; administrador: { idEmp: string } },
  accion: string,
) {
  try {
    await registrarBitacora({
      idEmp: registro.administrador.idEmp,
      idAdmin: registro.idAdmin,
      accion,
      entidad: "Administrador",
    });
  } catch {
    console.error("[BITACORA_ERROR]", { accion });
  }
}

export async function verificarCodigo(idFlujo: string, codigo: string): Promise<ResultadoVerificacion> {
  const registro = await prisma.recuperacionContrasenia.findUnique({
    where: { idFlujo },

    select: {
      idRec: true, codigoHash: true, expiraEn: true, usadoEn: true, tokenHash: true, intentos: true,
      idAdmin: true, administrador: { select: { idEmp: true } },
    },

  });
  const ahora = new Date();

  // se calcula el HMAC siempre para que tarde igual con un flujo inexistente
  const coincide = iguales(
    hashCodigo(idFlujo, codigo),
    registro?.codigoHash ?? hashCodigo(idFlujo, "sin-flujo"),
  );

  if (!registro || registro.usadoEn || registro.tokenHash || registro.expiraEn <= ahora) {
    return { ok: false, agotado: false };
  }

  // se cuenta el intento antes de comparar y de forma atomica, para que intentos
  // en paralelo no superen el maximo
  const contado = await prisma.recuperacionContrasenia.updateMany({
    where: { idRec: registro.idRec, intentos: { lt: MAX_INTENTOS_CODIGO } },
    data: { intentos: { increment: 1 } },
  });

  // ya no quedaban intentos: alguien sigue probando con un codigo bloqueado
  if (contado.count !== 1) {
    await registrarIntentoCodigo(registro, "RECUPERACION_CODIGO_AGOTADO");
    return { ok: false, agotado: true };
  }

  if (!coincide) {
    const agotado = registro.intentos + 1 >= MAX_INTENTOS_CODIGO;
    await registrarIntentoCodigo(registro, agotado ? "RECUPERACION_CODIGO_AGOTADO" : "RECUPERACION_CODIGO_INCORRECTO");
    return { ok: false, agotado };
  }

  const token = generarToken();
  // solo un verificador puede cambiar el estado: el codigo sirve una sola vez
  const emitido = await prisma.recuperacionContrasenia.updateMany({
    where: { idRec: registro.idRec, tokenHash: null, usadoEn: null },
    data: { tokenHash: hashToken(token), tokenExpiraEn: new Date(ahora.getTime() + VIGENCIA_TOKEN_MS) },
  });
  if (emitido.count !== 1) return { ok: false, agotado: false };
  return { ok: true, token };
}

export type ResultadoRestablecer =
  | { ok: true }
  | { ok: false; motivo: "token" | "igual" | "datos" };

export async function restablecerContrasenia(token: string, contrasenia: string): Promise<ResultadoRestablecer> {
  const ahora = new Date();
  const registro = await prisma.recuperacionContrasenia.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      idRec: true,
      usadoEn: true,
      tokenExpiraEn: true,
      administrador: {
        select: {
          idAdmin: true,
          idEmp: true,
          nombreAdmin: true,
          correoAdmin: true,
          contraseniaAdmin: true,
          empresa: { select: { estatusEmp: true } },
        },
      },
    },
  });

  if (
    !registro ||
    registro.usadoEn ||
    !registro.tokenExpiraEn ||
    registro.tokenExpiraEn <= ahora ||
    registro.administrador.empresa.estatusEmp !== "ACTIVO"
  ) {
    return { ok: false, motivo: "token" };
  }

  const admin = registro.administrador;
  if ([admin.nombreAdmin, admin.correoAdmin].some((v) => comparable(v) === comparable(contrasenia))) {
    return { ok: false, motivo: "datos" };
  }
  if (await verifyPassword(contrasenia, admin.contraseniaAdmin)) {
    return { ok: false, motivo: "igual" };
  }

  const nuevoHash = await hashPassword(contrasenia);
  try {
    await prisma.$transaction(async (tx) => {
      // marcar el token como usado es lo primero: si otro lo uso antes, no se cambia nada
      const marcado = await tx.recuperacionContrasenia.updateMany({
        where: { idRec: registro.idRec, usadoEn: null },
        data: { usadoEn: ahora },
      });
      if (marcado.count !== 1) throw new TokenYaUsado();

      await tx.administrador.update({
        where: { idAdmin: admin.idAdmin },
        data: {
          contraseniaAdmin: nuevoHash,
          intentosFallidos: 0,
          bloqueadoHasta: null,
          // invalida las sesiones emitidas antes de este momento
          credencialesActualizadasEn: ahora,
        },
      });

      await registrarBitacora(
        { idEmp: admin.idEmp, idAdmin: admin.idAdmin, accion: "CONTRASENIA_RESTABLECIDA", entidad: "Administrador" },
        tx,
      );
    });
  } catch (error) {
    if (error instanceof TokenYaUsado) return { ok: false, motivo: "token" };
    throw error;
  }

  // el aviso es secundario: si falla, el cambio ya esta hecho y no se revierte
  try {
    await enviarCorreo({
      para: admin.correoAdmin,
      asunto: "Tu contraseña de GFW Modular Systems fue cambiada",
      texto:
        "La contraseña de tu cuenta se acaba de cambiar y se cerraron tus sesiones abiertas.\n\n" +
        `Si no fuiste tú, contacta a soporte: ${SOPORTE_CORREO}.`,
      html: renderCorreoHtml({
        titulo: "Tu contraseña fue cambiada",
        contenidoHtml:
          "<p>La contraseña de tu cuenta se acaba de cambiar y se cerraron tus sesiones abiertas.</p>" +
          `<p>Si no fuiste tú, contacta a soporte: <a href="mailto:${escapeHtml(SOPORTE_CORREO)}" style="color:#315c48;">${escapeHtml(SOPORTE_CORREO)}</a>.</p>`,
        notaPie: "Protege tu cuenta y no compartas tu contraseña.",
      }),
    });
  } catch {
    // ya se registro el fallo sin datos sensibles
  }
  return { ok: true };
}

class TokenYaUsado extends Error {}
