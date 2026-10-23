import "server-only";
import { AppError } from "@/lib/errors";
import { ZodError } from "zod";
import { MAX_LOGO_BYTES } from "@/lib/validation/logo";

export function logoInputError(message: string): never {
  throw new ZodError([{ code: "custom", path: ["logo"], message }]);
}
async function boundedBody(req: Request, limit: number) {
  const reader = req.body?.getReader();
  if (!reader) throw new AppError(400, "Datos inválidos");
  const chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw new AppError(413, "La solicitud supera el tamaño permitido"); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks, size);
}
export async function readRegistration(req: Request): Promise<{ body: unknown; logo: File | null }> {
  let expected: string;
  try { expected = new URL(process.env.NEXTAUTH_URL ?? "").origin; }
  catch { throw new AppError(503, "Servicio no disponible"); }
  if (req.headers.get("origin") !== expected) throw new AppError(403, "Solicitud no permitida");
  const type = req.headers.get("content-type") ?? "";
  const json = /^application\/json(?:;|$)/i.test(type);
  const multipart = /^multipart\/form-data(?:;|$)/i.test(type);
  if (!json && !multipart) throw new AppError(415, "Formato no permitido");
  const bytes = await boundedBody(req, json ? 16 * 1024 : MAX_LOGO_BYTES + 64 * 1024);
  try {
    if (json) return { body: JSON.parse(bytes.toString("utf8")), logo: null };
    const form = await new Response(bytes, { headers: { "content-type": type } }).formData();
    const keys = [...form.keys()];
    if (keys.some((key) => !["datos", "logo"].includes(key)) || form.getAll("datos").length !== 1 || form.getAll("logo").length > 1) throw new Error("Invalid parts");
    const data = form.get("datos"), logo = form.get("logo");
    if (typeof data !== "string" || (logo !== null && typeof logo === "string")) throw new Error("Invalid parts");
    if (Buffer.byteLength(data, "utf8") > 16 * 1024) throw new AppError(413, "Los datos superan el tamaño permitido");
    return { body: JSON.parse(data), logo };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(400, "Datos inválidos");
  }
}
