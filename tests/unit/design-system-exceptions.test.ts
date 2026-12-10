import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { expect, it } from "vitest";

const raiz = process.cwd();

function archivosTsx(dir: string): string[] {
  return readdirSync(dir).flatMap((nombre) => {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) return archivosTsx(ruta);
    return ruta.endsWith(".tsx") ? [ruta] : [];
  });
}

// cuenta los <button> nativos por archivo (el Button de la biblioteca empieza con mayúscula)
function botonesNativos() {
  const conteo: Record<string, number> = {};
  for (const ruta of archivosTsx(join(raiz, "src"))) {
    const total = readFileSync(ruta, "utf8").match(/<button[\s>]/g)?.length ?? 0;
    if (total) conteo[relative(raiz, ruta).split(sep).join("/")] = total;
  }
  return conteo;
}

// suma la columna «Botones» de la tabla de excepciones de la guía
function botonesDocumentados() {
  const doc = readFileSync(join(raiz, "docs/design-system-usage.md"), "utf8");
  const tabla = doc.split("<!-- tabla-excepciones:inicio -->")[1]?.split("<!-- tabla-excepciones:fin -->")[0] ?? "";
  const conteo: Record<string, number> = {};
  for (const fila of tabla.split("\n")) {
    const celdas = fila.split("|").map((c) => c.trim());
    const archivo = celdas[1]?.match(/^`(src\/[^`]+)`$/)?.[1];
    const botones = Number(celdas[3]);
    if (archivo && Number.isInteger(botones)) conteo[archivo] = (conteo[archivo] ?? 0) + botones;
  }
  return conteo;
}

it("cada <button> nativo que queda está registrado como excepción en docs/design-system-usage.md", () => {
  const documentados = botonesDocumentados();
  expect(Object.keys(documentados).length).toBeGreaterThan(0);
  expect(botonesNativos()).toEqual(documentados);
});
