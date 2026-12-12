import { z } from "zod";
import { DEFAULT_MAP_SIZE, MAP_SIZE_MAX, MAP_SIZE_MIN } from "@/lib/mapas/size";
import { MIN_RESIZE_SIZE } from "@/lib/mapas/resize";

const areaNameInputSchema = z.string()
  .trim()
  .min(1, "Escribe un nombre para el área. Por ejemplo, el nombre con el que la identifican tus visitantes.")
  .max(100, "El nombre del área no puede superar los 100 caracteres.");

export const areaInfoFormSchema = z.object({
  name: areaNameInputSchema,
  description: z.string().max(2000, "La descripción no puede superar los 2000 caracteres."),
  imageDataUrl: z.string().nullable(),
}).strict();

export const mapAreaNameFormSchema = z.object({
  name: areaNameInputSchema,
}).strict();

const selectionDimensionSchema = (label: string) => z.string()
  .trim()
  .min(1, `Escribe el ${label} de la selección.`)
  .regex(/^\d+$/, `El ${label} debe ser un número entero.`)
  .refine(
    (value) => Number.isSafeInteger(Number(value)) && Number(value) >= MIN_RESIZE_SIZE,
    `El ${label} debe ser de al menos ${MIN_RESIZE_SIZE} px.`,
  );

export const selectionSizeSchema = z.object({
  width: selectionDimensionSchema("ancho"),
  height: selectionDimensionSchema("alto"),
}).strict();

// misma regla para el formulario del editor y para la API (mapaSchema)
const mapNombreSchema = z.string()
  .trim()
  .min(1, "Escribe un nombre para el mapa.")
  .max(100, "El nombre del mapa no puede superar los 100 caracteres.");

export const mapNameFormSchema = z.object({ nombre: mapNombreSchema }).strict();

const mapDimensionSchema = (label: string) => z.string()
  .trim()
  .min(1, `Escribe el ${label} del mapa.`)
  .regex(/^\d+$/, `El ${label} debe ser un número entero.`)
  .refine(
    (value) => Number(value) >= MAP_SIZE_MIN && Number(value) <= MAP_SIZE_MAX,
    `El ${label} debe estar entre ${MAP_SIZE_MIN} y ${MAP_SIZE_MAX} px.`,
  );

export const mapCustomSizeSchema = z.object({
  width: mapDimensionSchema("ancho"),
  height: mapDimensionSchema("alto"),
}).strict();

// Rutas relativas de almacenamiento; las imágenes se cargan por separado.
const imagen = z.string().max(512).regex(/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_.-]+)+$/).refine((v) => !v.split("/").includes("..")).nullable().default(null);
export const areaDetailsSchema = z.object({
  nombre: z.string().trim().min(1).max(100),
  descripcion: z.string().max(2000).default(""),
  imagen,
}).strict();
export const actualizarAreaSchema = areaDetailsSchema.extend({ version: z.number().int().positive().max(2147483646) });
const punto = z.object({ x: z.number().finite().min(-1000000).max(1000000), y: z.number().finite().min(-1000000).max(1000000) }).strict();
const puerta = z.object({
  id: z.string().min(1).max(64),
  edge: z.number().int().min(0).max(999),
  offset: z.number().finite().min(0).max(1000000),
  width: z.number().finite().min(8).max(500),
  swing: z.union([z.literal(-1), z.literal(1)]),
}).strict();
const figura = z.object({
  idFigura: z.string().uuid().optional(),
  tipo: z.enum(["LINEA", "CUADRADO", "TRIANGULO", "POLIGONO"]),
  color: z.string().regex(/^#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?$/).nullable().default(null),
  rotacion: z.number().finite().min(-360).max(360).default(0),
  vertices: z.array(punto).min(2).max(1000),
  puertas: z.array(puerta).max(40).default([]),
  orden: z.number().int().min(0).max(10000).default(0),
  area: areaDetailsSchema.extend({ idArea: z.string().uuid().optional() }).nullable().default(null),
}).strict().superRefine((v, ctx) => {
  const minimo = v.tipo === "LINEA" ? 2 : 3;
  if (v.vertices.length < minimo) ctx.addIssue({ code: "custom", path: ["vertices"], message: "Vértices insuficientes" });
  if (v.tipo === "LINEA") {
    if (v.puertas.length > 0) ctx.addIssue({ code: "custom", path: ["puertas"], message: "Las líneas no admiten puertas" });
    return;
  }
  const count = v.vertices.length;
  const starts: number[] = v.vertices.map((p, index) => {
    const next = v.vertices[(index + 1) % count];
    return Math.hypot(next.x - p.x, next.y - p.y);
  });
  v.puertas.forEach((door, index) => {
    const length = starts[door.edge];
    if (door.edge >= count || !Number.isFinite(length) || length <= 0) {
      ctx.addIssue({ code: "custom", path: ["puertas", index, "edge"], message: "Arista inválida" });
      return;
    }
    if (door.width > length + 0.5 || door.offset + door.width > length + 0.5) {
      ctx.addIssue({ code: "custom", path: ["puertas", index], message: "La puerta no cabe en la arista" });
    }
    for (let other = 0; other < index; other += 1) {
      const previous = v.puertas[other];
      if (previous.edge !== door.edge) continue;
      if (door.offset < previous.offset + previous.width - 0.5 && previous.offset < door.offset + door.width - 0.5) {
        ctx.addIssue({ code: "custom", path: ["puertas", index], message: "Las puertas no pueden solaparse" });
      }
    }
  });
});
export const mapaSchema = z.object({
  nombre: mapNombreSchema, imagenMapa: imagen,
  ancho: z.number().int().min(MAP_SIZE_MIN).max(MAP_SIZE_MAX).default(DEFAULT_MAP_SIZE.width),
  alto: z.number().int().min(MAP_SIZE_MIN).max(MAP_SIZE_MAX).default(DEFAULT_MAP_SIZE.height),
  figuras: z.array(figura).max(500),
}).strict();
export const actualizarMapaSchema = mapaSchema.extend({ version: z.number().int().positive().max(2147483646) });
export const mapaIdSchema = z.string().uuid();
