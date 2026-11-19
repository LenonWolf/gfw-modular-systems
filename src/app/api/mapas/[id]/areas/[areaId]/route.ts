import { obtenerArea, actualizarArea } from "@/lib/server/areas";
import { mapaResponse } from "@/lib/server/mapas";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string; areaId: string }> };
export async function GET(_req: Request, context: Context) {
  return mapaResponse(async () => {
    const { id, areaId } = await context.params;
    return obtenerArea(id, areaId);
  });
}
export async function PATCH(req: Request, context: Context) {
  return mapaResponse(async () => {
    const { id, areaId } = await context.params;
    return actualizarArea(req, id, areaId);
  });
}
