import { mapaResponse, obtenerMapa, actualizarMapa, eliminarMapa } from "@/lib/server/mapas";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
export async function GET(_req: Request, context: Context) {
  return mapaResponse(async () => obtenerMapa((await context.params).id));
}
export async function PUT(req: Request, context: Context) {
  return mapaResponse(async () => actualizarMapa(req, (await context.params).id));
}
export async function DELETE(req: Request, context: Context) {
  return mapaResponse(async () => eliminarMapa(req, (await context.params).id));
}
