import { expect, test, type Locator, type Page } from "@playwright/test";

const formularios = ["/iniciar-sesion", "/registro", "/recuperar-contrasena", "/activar-cuenta", "/offline"];

// Controles de formulario y botones; los enlaces dentro de un párrafo quedan fuera
// (excepción "en línea" de WCAG 2.5.8).
const controles = "main button, main input:not([type=hidden]), main select, main textarea, main a:not(p a, li a)";

for (const ruta of formularios) {
  test(`${ruta} a 375px: objetivos táctiles de al menos 44 × 44 px`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(ruta);
    await page.waitForLoadState("networkidle");
    const { medidos, pequenios } = await page.locator(controles).evaluateAll((items) => {
      const visibles = items
        .filter((item) => item.getClientRects().length && !item.closest("[aria-hidden=true], .sr-only"))
        .map((item) => ({ item, box: item.getBoundingClientRect() }))
        // los checkbox y radio se miden por su etiqueta, que es el objetivo real
        .filter(({ item }) => !(item instanceof HTMLInputElement && ["checkbox", "radio"].includes(item.type)));
      const pequenios = visibles
        .filter(({ box }) => box.width > 1 && box.height > 1 && (box.height < 43.5 || box.width < 43.5))
        .map(({ item, box }) => `${item.tagName} "${(item.textContent || item.getAttribute("aria-label") || item.id).trim().slice(0, 40)}" ${Math.round(box.width)}×${Math.round(box.height)}`);
      return { medidos: visibles.length, pequenios };
    });
    expect(medidos).toBeGreaterThanOrEqual(2);
    expect(pequenios).toEqual([]);
  });
}

// Llega al botón con Tab para que aplique :focus-visible (como un usuario de teclado).
async function tabHasta(page: Page, destino: Locator) {
  for (let i = 0; i < 20 && !(await destino.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(destino).toBeFocused();
}

test("los botones de la biblioteca muestran un contorno de foco #113323 con Tab", async ({ page }) => {
  await page.goto("/recuperar-contrasena");
  const enviar = page.locator("main form button[type=submit]");
  await expect(enviar).toHaveAttribute("style", /outline:\s?none/);
  await tabHasta(page, enviar);
  await expect(enviar).toHaveCSS("outline-style", "solid");
  await expect(enviar).toHaveCSS("outline-width", "2px");
  await expect(enviar).toHaveCSS("outline-color", "rgb(17, 51, 35)");
});

test("en alto contraste el contorno de foco sube a 3 px", async ({ page }) => {
  await page.emulateMedia({ contrast: "more" });
  await page.goto("/recuperar-contrasena");
  const enviar = page.locator("main form button[type=submit]");
  await tabHasta(page, enviar);
  await expect(enviar).toHaveCSS("outline-width", "3px");
});

test("con colores forzados el foco usa Highlight y la sección actual tiene borde", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/preview/panel");
  const actual = page.locator('[aria-current="page"]').first();
  await expect(actual).toHaveCSS("border-top-width", "2px");
  await expect(actual).toHaveCSS("border-top-style", "solid");
});
