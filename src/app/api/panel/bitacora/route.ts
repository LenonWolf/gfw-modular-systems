import { NextResponse } from "next/server";
import { authorizedAccount } from "@/lib/server/session";
import { AppError, Errores } from "@/lib/errors";
import { paginaBitacora } from "@/lib/server/panel-bitacora";
import { conRespuestaPrivada } from "@/lib/server/respuesta-privada";
import { leerBitacoraQuery } from "@/lib/validation/panel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = conRespuestaPrivada(async (req: Request) => {
  const account = await authorizedAccount();
  if (!account) throw Errores.noAutenticado();

  const consulta = leerBitacoraQuery(new URL(req.url).searchParams);
  if (!consulta.success) throw new AppError(400, consulta.error.issues[0]?.message ?? "La consulta no es válida.");

  // la empresa sale de la sesión, nunca de la URL
  const pagina = await paginaBitacora(account.empresa.idEmp, consulta.data);
  return NextResponse.json(pagina);
});
