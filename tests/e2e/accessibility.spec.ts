import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { iniciarSesion, requiereSesion } from "./session";

const etiquetas = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const secciones = ["Resumen", "Mapas y áreas", "Módulos informativos", "Bitácora", "Empresa y cuenta"];

async function auditar(page: Page, nombre: string, excluir: string[] = []) {
  // La animación de entrada del panel mezcla colores a mitad de transición.
  await page.emulateMedia({ reducedMotion: "reduce" });
  let builder = new AxeBuilder({ page }).withTags(etiquetas);
  for (const selector of excluir) builder = builder.exclude(selector);
  const { violations } = await builder.analyze();
  const graves = violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({ vista: nombre, regla: v.id, impacto: v.impact, nodos: v.nodes.map((n) => n.target.join(" ")) }));
  expect(graves, `${nombre}: ${JSON.stringify(graves, null, 2)}`).toEqual([]);
}

async function abrirSeccion(page: Page, nombre: string) {
  const menu = page.getByRole("button", { name: "Menú", exact: true });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("button", { name: nombre, exact: true }).click();
  await expect(page.getByRole("heading", { name: nombre, exact: true, level: 1 })).toBeVisible();
}

const publicas = [
  ["/", "Inicio"],
  ["/iniciar-sesion", "Iniciar sesión"],
  ["/registro", "Registro"],
  ["/recuperar-contrasena", "Recuperar contraseña"],
  ["/offline", "Sin conexión"],
  ["/aviso-de-privacidad", "Aviso de privacidad"],
  ["/condiciones-de-uso", "Condiciones de uso"],
] as const;

test.describe("axe: rutas públicas", () => {
  for (const [ruta, nombre] of publicas) {
    test(`${nombre} (${ruta}) no tiene violaciones graves`, async ({ page }) => {
      await page.goto(ruta);
      await page.waitForLoadState("networkidle");
      await auditar(page, ruta);
    });
  }

  for (const ancho of [1440, 375]) {
    test(`panel de demostración a ${ancho}px no tiene violaciones graves`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: 900 });
      await page.goto("/preview/panel");
      for (const seccion of secciones) {
        if (seccion !== "Resumen") await abrirSeccion(page, seccion);
        await auditar(page, `/preview/panel · ${seccion} · ${ancho}px`);
      }
    });
  }
});

test.describe("axe: rutas con sesión", () => {
  test.beforeEach(async ({ page }) => {
    requiereSesion();
    await iniciarSesion(page);
  });

  test("panel no tiene violaciones graves en ninguna sección", async ({ page }) => {
    await page.goto("/panel");
    for (const seccion of secciones) {
      if (seccion !== "Resumen") await abrirSeccion(page, seccion);
      await auditar(page, `/panel · ${seccion}`);
    }
  });

  test("editor de mapas no tiene violaciones graves (sin el lienzo)", async ({ page }) => {
    await page.goto("/mapa");
    await page.waitForLoadState("networkidle");
    // El lienzo Konva es un <canvas> con alternativa textual; ver docs/pwa-and-accessibility.md.
    await auditar(page, "/mapa", ["canvas"]);
  });
});
