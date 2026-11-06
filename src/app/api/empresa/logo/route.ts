import { authorizedAccount } from "@/lib/server/session";
import { downloadLogo } from "@/lib/server/logo";
import { manejarError } from "@/lib/errors";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const account = await authorizedAccount();
    if (!account) return Response.json({ error: "No autenticado" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
    if (!account.empresa.logo) return Response.json({ error: "Logo no disponible" }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
    const bytes = await downloadLogo(account.empresa.logo);
    return new Response(Buffer.from(bytes), { headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" } });
  } catch (error) { const response = manejarError(error); response.headers.set("Cache-Control", "private, no-store"); return response; }
}
