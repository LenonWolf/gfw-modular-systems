import { mapaResponse, listarMapas, crearMapa } from "@/lib/server/mapas";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: Request) { return mapaResponse(() => listarMapas(req)); }
export async function POST(req: Request) { return mapaResponse(() => crearMapa(req), 201); }
