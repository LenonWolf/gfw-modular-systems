import { NextResponse } from "next/server";
import { authorizedAccount } from "@/lib/server/session";
import { Errores } from "@/lib/errors";
import { mapasDelPanel } from "@/lib/server/panel-mapas";
import { conRespuestaPrivada } from "@/lib/server/respuesta-privada";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = conRespuestaPrivada(async () => {
  const account = await authorizedAccount();
  if (!account) throw Errores.noAutenticado();
  return NextResponse.json(await mapasDelPanel(account.empresa.idEmp));
});
