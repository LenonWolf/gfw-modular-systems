import { AppError, conManejoErrores } from "@/lib/errors";
import {
  MENSAJE_SOLICITUD_NEUTRAL,
  enmascararCorreo,
  solicitarRecuperacionSchema,
} from "@/lib/contracts/password-recovery";
import { solicitarRecuperacion } from "@/lib/server/recovery";
import { dentroDelLimite, ipDe } from "@/lib/server/rate-limit";
import {
  conCabecerasSeguras,
  fijarCookieFlujo,
  leerCookieFlujo,
  leerJson,
  respuestaJson,
  verificarOrigen,
} from "@/lib/server/recovery-http";

export const runtime = "nodejs";

const MAX_SOLICITUDES_POR_IP = 10;

// sirve para pedir el primer codigo y tambien para reenviarlo (sin correo en el body)
export const POST = conCabecerasSeguras(
  conManejoErrores(async (req) => {
    verificarOrigen(req);
    const { correoAdmin } = solicitarRecuperacionSchema.parse(await leerJson(req));
    const previo = await leerCookieFlujo();

    const correo = correoAdmin ?? previo?.c;
    if (!correo) throw new AppError(400, "Datos inválidos");

    const permitidoPorIp = await dentroDelLimite("solicitar", ipDe(req), MAX_SOLICITUDES_POR_IP);
    const { idFlujo } = await solicitarRecuperacion({
      correo,
      permitidoPorIp,
      idFlujoPrevio: previo?.c === correo ? previo.f : undefined,
    });

    await fijarCookieFlujo({ f: idFlujo, c: correo, m: enmascararCorreo(correo) });
    // misma respuesta exista o no la cuenta, este o no limitada
    return respuestaJson({ ok: true, mensaje: MENSAJE_SOLICITUD_NEUTRAL }, 202);
  }),
);
