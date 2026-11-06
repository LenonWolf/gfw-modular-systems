import { z } from "zod";

// Rutas relativas de almacenamiento; las imágenes se cargan por separado.
const imagen = z.string().max(512).regex(/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_.-]+)+$/).refine((v) => !v.split("/").includes("..")).nullable().default(null);
const punto = z.object({ x: z.number().finite().min(-1000000).max(1000000), y: z.number().finite().min(-1000000).max(1000000) }).strict();
const figura = z.object({
  idFigura: z.string().uuid().optional(),
  tipo: z.enum(["LINEA", "CUADRADO", "TRIANGULO", "POLIGONO"]),
  color: z.string().regex(/^#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?$/).nullable().default(null),
  rotacion: z.number().finite().min(-360).max(360).default(0),
  vertices: z.array(punto).min(2).max(1000),
  orden: z.number().int().min(0).max(10000).default(0),
  area: z.object({ idArea: z.string().uuid().optional(), nombre: z.string().trim().min(1).max(100), descripcion: z.string().max(2000).default(""), imagen }).strict().nullable().default(null),
}).strict().superRefine((v, ctx) => {
  const minimo = v.tipo === "LINEA" ? 2 : 3;
  if (v.vertices.length < minimo) ctx.addIssue({ code: "custom", path: ["vertices"], message: "Vértices insuficientes" });
});
export const mapaSchema = z.object({
  nombre: z.string().trim().min(1).max(100), imagenMapa: imagen,
  ancho: z.number().int().min(1).max(20000).default(900),
  alto: z.number().int().min(1).max(20000).default(600),
  figuras: z.array(figura).max(500),
}).strict();
export const actualizarMapaSchema = mapaSchema.extend({ version: z.number().int().positive().max(2147483646) });
export const mapaIdSchema = z.string().uuid();
