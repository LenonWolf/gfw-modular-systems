import { authorizedAccount } from "@/lib/server/session";
import { AppError, manejarError } from "@/lib/errors";
import { registrarBitacora } from "@/lib/audit";
import { prepareLogo, uploadLogo, downloadLogo, deleteLogo } from "@/lib/server/logo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function account() {
  const user = await authorizedAccount();
  if (!user) throw new AppError(401, "No autenticado");
  return user;
}
export async function POST(req: Request) {
  try {
    const user = await account();
    if (!process.env.NEXTAUTH_URL || req.headers.get("origin") !== new URL(process.env.NEXTAUTH_URL).origin) throw new AppError(403, "Solicitud no permitida");
    const type = req.headers.get("content-type") ?? "";
    if (!["image/png", "image/jpeg", "image/webp"].includes(type)) throw new AppError(415, "Formato no permitido");
    const reader = req.body?.getReader();
    if (!reader) throw new AppError(400, "Imagen requerida");
    const chunks: Uint8Array[] = []; let size = 0;
    try {
      while (true) {
        const { value, done } = await reader.read(); if (done) break;
        size += value.length;
        if (size > 2 * 1024 * 1024) { await reader.cancel(); throw new AppError(413, "Imagen demasiado grande"); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    const file = new File([Buffer.concat(chunks, size)], `imagen.${type === "image/jpeg" ? "jpg" : type.split("/")[1]}`, { type });
    // Usa el almacenamiento privado ya configurado; sin crear buckets externos.
    const path = await uploadLogo(user.empresa.idEmp, await prepareLogo(file));
    // si no se puede registrar, la imagen se borra: nada se sube sin dejar rastro
    try {
      await registrarBitacora({
        idEmp: user.empresa.idEmp,
        idAdmin: user.idAdmin,
        accion: "IMAGEN_SUBIDA",
        entidad: "Imagen",
        detalle: { ruta: path, tipo: type, bytes: size },
      });
    } catch (error) {
      await deleteLogo(path).catch(() => {});
      throw error;
    }

    return Response.json({ path }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (e) { return manejarError(e); }
}
export async function GET(req: Request) {
  try {
    const user = await account();
    const path = new URL(req.url).searchParams.get("path") ?? "";
    if (!new RegExp(`^${user.empresa.idEmp}/[a-f0-9-]+\\.webp$`).test(path)) throw new AppError(404, "Imagen no encontrada");
    return new Response(Buffer.from(await downloadLogo(path)), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch (e) { return manejarError(e); }
}
