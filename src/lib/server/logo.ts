import "server-only";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/errors";
import { checkLogoHeader, checkLogoDimensions, MAX_LOGO_BYTES } from "@/lib/validation/logo";
import { logoInputError } from "./registration-request";

export async function prepareLogo(file: File): Promise<Buffer> {
  try {
    if (!file.size || file.size > MAX_LOGO_BYTES) throw new Error("El logo admite hasta 2 MiB.");
    const bytes = Buffer.from(await file.arrayBuffer());
    checkLogoHeader(file.name, file.type, bytes.length, bytes.subarray(0, 12));
    const image = sharp(bytes, { limitInputPixels: 16_000_000, failOn: "warning" });
    const metadata = await image.metadata();
    if (!metadata.width || !metadata.height || (metadata.pages ?? 1) !== 1 || !["png", "jpeg", "webp"].includes(metadata.format ?? "")) throw new Error("Formato no permitido.");
    checkLogoDimensions(metadata.width, metadata.height);
    const raster = await image.rotate().webp({ quality: 85 }).toBuffer();
    if (raster.length > MAX_LOGO_BYTES) throw new Error("El logo procesado supera 2 MiB.");
    return raster;
  } catch { return logoInputError("Selecciona un PNG, JPEG o WebP válido, sin animación, de hasta 2 MiB y 4096 px por lado."); }
}
async function bucket() {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY, name = process.env.SUPABASE_LOGOS_BUCKET;
  if (!url || !key || !name) throw new AppError(503, "El servicio de logos no está disponible");
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.storage.getBucket(name);
  if (error || !data || data.public || !data.file_size_limit || Number(data.file_size_limit) > MAX_LOGO_BYTES) throw new AppError(503, "El almacenamiento privado de logos no está disponible");
  return client.storage.from(name);
}
export async function uploadLogo(idEmp: string, bytes: Buffer): Promise<string> {
  const path = `${idEmp}/${randomUUID()}.webp`;
  const { error } = await (await bucket()).upload(path, bytes, { contentType: "image/webp", upsert: false });
  if (error) throw new AppError(503, "El servicio de logos no está disponible");
  return path;
}
export async function deleteLogo(path: string) {
  const { error } = await (await bucket()).remove([path]);
  if (error) throw new AppError(503, "No se pudo retirar el logo");
}
export async function downloadLogo(path: string): Promise<Uint8Array> {
  const { data, error } = await (await bucket()).download(path);
  if (error || !data) throw new AppError(503, "El logo no está disponible");
  return new Uint8Array(await data.arrayBuffer());
}
export async function withRegistrationLogo<T>(idEmp: string, file: File | null, create: (path: string | null) => Promise<T>): Promise<T> {
  let path: string | null = null;
  if (file) path = await uploadLogo(idEmp, await prepareLogo(file));
  try { return await create(path); }
  catch (error) {
    if (path) {
      try { await deleteLogo(path); }
      catch { console.error("[LOGO_CLEANUP_PENDING]", { operationId: randomUUID(), path }); }
    }
    throw error;
  }
}
