import { NextResponse } from "next/server";
import { activarCuentaSchema } from "@/lib/contracts/invitacion";
import { conManejoErrores } from "@/lib/errors";
import { activarCuenta, verificarTokenInvitacion } from "@/lib/server/invitacion";
import { dentroDelLimite, ipDe } from "@/lib/server/rate-limit";
import {
  conCabecerasSeguras,
  leerJson,
  respuestaJson,
  verificarOrigen,
} from "@/lib/server/recovery-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_ACTIVACIONES_POR_IP = 20;
const CACHE_CONTROL = "private, no-store, max-age=0";

function conCachePrivada(handler: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    const response = await conCabecerasSeguras(
      conManejoErrores(handler),
    )(req);
    response.headers.set("Cache-Control", CACHE_CONTROL);
    response.headers.set("X-Content-Type-Options", "nosniff");
    return response;
  };
}

async function verificarLimite(req: Request): Promise<boolean> {
  return dentroDelLimite("activar", ipDe(req), MAX_ACTIVACIONES_POR_IP);
}

export const GET = conCachePrivada(async (req: Request) => {
  if (!(await verificarLimite(req))) {
    return respuestaJson({ error: "Demasiadas consultas. Inténtalo más tarde." }, 429);
  }

  const token = new URL(req.url).searchParams.get("token");
  if (!token || token.length > 256) {
    return respuestaJson({ valido: false });
  }
  return NextResponse.json(await verificarTokenInvitacion(token));
});

export const POST = conCachePrivada(async (req: Request) => {
  verificarOrigen(req);
  if (!(await verificarLimite(req))) {
    return respuestaJson({ error: "Demasiados intentos. Inténtalo más tarde." }, 429);
  }

  const datos = activarCuentaSchema.parse(await leerJson(req));
  await activarCuenta(datos.token, datos.nuevaContrasenia);
  return respuestaJson({ ok: true });
});
