import { conManejoErrores } from "@/lib/errors";
import { codigoSchema } from "@/lib/contracts/password-recovery";
import { verificarCodigo } from "@/lib/server/recovery";
import { dentroDelLimite, ipDe } from "@/lib/server/rate-limit";
import {
  borrarCookieFlujo,
  conCabecerasSeguras,
  fijarCookieToken,
  leerCookieFlujo,
  leerJson,
  respuestaJson,
  verificarOrigen,
} from "@/lib/server/recovery-http";

export const runtime = "nodejs";

const MAX_INTENTOS_POR_IP = 20;

export const POST = conCabecerasSeguras(
  conManejoErrores(async (req) => {
    verificarOrigen(req);

    // el limite por IP se cuenta antes de mirar el codigo, para frenar la fuerza bruta
    if (!(await dentroDelLimite("verificar", ipDe(req), MAX_INTENTOS_POR_IP))) {
      return respuestaJson({ error: "Demasiados intentos. Inténtalo más tarde." }, 429);
    }

    const { codigo } = codigoSchema.parse(await leerJson(req));
    const flujo = await leerCookieFlujo();
    if (!flujo) {
      return respuestaJson({ error: "Tu solicitud venció. Solicita un código nuevo.", reiniciar: true }, 400);
    }

    const resultado = await verificarCodigo(flujo.f, codigo);
    if (!resultado.ok) {
      // no se dice si el codigo era incorrecto, vencido o de otro flujo
      return respuestaJson(
        {
          error: resultado.agotado
            ? "Se agotaron los intentos. Solicita un código nuevo."
            : "Código incorrecto o vencido",
          agotado: resultado.agotado,
        },
        400,
      );
    }

    await fijarCookieToken(resultado.token);
    await borrarCookieFlujo();
    return respuestaJson({ ok: true });
  }),
);
