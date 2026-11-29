import {
  MAX_AREA_IMAGE_BYTES,
  MAX_AREA_IMAGE_DATA_URL_LENGTH,
} from "./area-storage";

export const AREA_IMAGE_MAX_SIDE = 1600;

const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];

export function validateAreaImageFile(file: Pick<File, "type" | "size">) {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    throw new Error("Selecciona una imagen PNG, JPEG o WebP.");
  }
  if (!file.size || file.size > MAX_AREA_IMAGE_BYTES) {
    throw new Error("La imagen debe pesar hasta 2 MiB.");
  }
}

export async function prepareAreaImage(file: File): Promise<string> {
  validateAreaImageFile(file);

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("No se pudo leer la imagen. Elige otro archivo.");
  }

  try {
    const qualities = [0.82, 0.68, 0.55, 0.42];
    let maxSide = AREA_IMAGE_MAX_SIDE;

    for (const quality of qualities) {
      const scale = Math.min(
        1,
        maxSide / Math.max(bitmap.width, bitmap.height)
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));

      const context = canvas.getContext("2d");
      if (!context) throw new Error("No se pudo procesar la imagen.");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      const dataUrl = canvas.toDataURL("image/webp", quality);
      if (dataUrl.length <= MAX_AREA_IMAGE_DATA_URL_LENGTH) return dataUrl;

      maxSide = Math.round(maxSide * 0.75);
    }
  } finally {
    bitmap.close();
  }

  throw new Error("La imagen sigue siendo demasiado grande para guardarse.");
}
