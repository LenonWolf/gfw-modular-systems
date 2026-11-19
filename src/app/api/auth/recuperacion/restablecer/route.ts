import { conManejoErrores } from "@/lib/errors";
import { nuevaContraseniaSchema } from "@/lib/contracts/password-recovery";
import { restablecerContrasenia } from "@/lib/server/recovery";
import {
  borrarCookieToken,
  conCabecerasSeguras,
  leerCookieToken,
  leerJson,
  respuestaJson,
  verificarOrigen,
} from "@/lib/server/recovery-http";

export const runtime = "nodejs";

export const POST = conCabecerasSeguras(
  conManejoErrores(async (req) => {
    verificarOrigen(req);
    const datos = nuevaContraseniaSchema.parse(await leerJson(req));

    const token = await leerCookieToken();
    if (!token) {
      return respuestaJson({ error: "Tu solicitud venció. Reinicia la recuperación.", reiniciar: true }, 400);
    }

    const resultado = await restablecerContrasenia(token, datos.contrasenia);
    if (!resultado.ok) {
      if (resultado.motivo === "token") {
        await borrarCookieToken();
        return respuestaJson({ error: "Tu solicitud venció. Reinicia la recuperación.", reiniciar: true }, 400);
      }
      // el token sigue vigente: el usuario puede corregir la contraseña sin repetir el codigo
      return respuestaJson(
        {
          error: "Datos inválidos",
          campos: ["contrasenia"],
          motivo: resultado.motivo,
        },
        400,
      );
    }

    await borrarCookieToken();
    return respuestaJson({ ok: true });
  }),
);
