export const MAX_LOGO_BYTES = 2 * 1024 * 1024;
export function checkLogoHeader(
  name: string,
  type: string,
  size: number,
  bytes: Uint8Array,
): void {
  if (!size || size > MAX_LOGO_BYTES)
    throw new Error("El logo debe pesar más de 0 bytes y hasta 2 MiB.");
  const ext = name.split(".").at(-1)?.toLowerCase();
  const ascii = (start: number, end: number) =>
    String.fromCharCode(...bytes.slice(start, end));
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => bytes[i] === b);
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp = ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP";
  if (!(
    (ext === "png" && type === "image/png" && png) ||
    (["jpg", "jpeg"].includes(ext ?? "") && type === "image/jpeg" && jpeg) ||
    (ext === "webp" && type === "image/webp" && webp)
  )) {
    throw new Error(
      "Selecciona un PNG, JPEG o WebP válido; su formato debe coincidir con la extensión.",
    );
  }
}
export function checkLogoDimensions(width: number, height: number): void {
  if (
    width < 1 ||
    height < 1 ||
    width > 4096 ||
    height > 4096 ||
    width * height > 16_000_000
  ) {
    throw new Error(
      "El logo admite hasta 4096 px por lado y 16 millones de píxeles.",
    );
  }
}
export async function validateLogo(file: File): Promise<void> {
  // Check size before reading or decoding the image.
  if (!file.size || file.size > MAX_LOGO_BYTES)
    throw new Error("El logo debe pesar más de 0 bytes y hasta 2 MiB.");
  checkLogoHeader(
    file.name,
    file.type,
    file.size,
    new Uint8Array(await file.slice(0, 12).arrayBuffer()),
  );
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("No se pudo leer la imagen. Elige un archivo sin daños.");
  }
  try {
    checkLogoDimensions(bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}
