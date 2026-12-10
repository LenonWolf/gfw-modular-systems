import { test, expect, type Page } from "@playwright/test";

// "Mapa de ejemplo" y "Acción" son el Dropdown de la biblioteca (combobox + listbox), no un <select>.
async function choose(page: Page, label: string, option: string) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

async function section(page: Page, name: string) {
  if (await page.getByRole("button", { name: "Menú", exact: true }).isVisible()) await page.getByRole("button", { name: "Menú", exact: true }).click();
  await page.getByRole("button", { name, exact: true }).click();
  await expect(page.getByRole("heading", { name, exact: true, level: 1 })).toBeVisible();
}

test("explores maps, linked modules and read-only log without API or web storage", async ({ page }) => {
  const apiRequests: string[] = [];
  page.on("request", (request) => { if (new URL(request.url()).pathname.startsWith("/api/")) apiRequests.push(request.url()); });
  await page.goto("/preview/panel");
  await expect(page.getByText(/Mapas, módulos y actividad de ejemplo/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Cerrar sesión/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Volver al inicio" })).toBeVisible();
  await section(page, "Mapas y áreas");
  const receptionDetails = page.getByRole("region", { name: "Áreas del mapa" }).getByText("Punto de bienvenida y orientación para visitantes.");
  await expect(receptionDetails).toBeHidden();
  await page.getByRole("button", { name: "Mostrar información de Recepción" }).click();
  await expect(receptionDetails).toBeVisible();
  await page.getByRole("button", { name: "Ocultar información de Recepción" }).click();
  await expect(receptionDetails).toBeHidden();
  await page.getByRole("button", { name: "03 Administración" }).click();
  await expect(page.getByRole("button", { name: "Ocultar información de Administración" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Áreas del mapa" })).toContainText("Área de coordinación");
  await page.getByRole("button", { name: /Guía de servicios/ }).click();
  await expect(page.getByRole("heading", { name: "Módulos informativos", exact: true })).toBeFocused();
  await expect(page.getByRole("region", { name: "Detalle del módulo" })).toContainText("Contenido de ejemplo en preparación");
  await page.getByLabel("Buscar módulos").fill("inexistente");
  await expect(page.getByText(/No encontramos módulos con esos filtros/)).toBeVisible();
  await page.getByRole("button", { name: "Limpiar filtros" }).click();
  await page.getByLabel("Estado del módulo").selectOption("Publicado");
  await expect(page.getByRole("status").filter({ hasText: /\d+ módulos?\b/ })).toContainText("3 módulos");
  await section(page, "Mapas y áreas");
  await choose(page, "Mapa de ejemplo", "Centro de servicios");
  await expect(page.getByRole("region", { name: "Áreas del mapa" })).toContainText("Información general sobre los servicios disponibles.");
  await page.getByRole("button", { name: "01 Orientación" }).focus(); await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "01 Orientación" })).toHaveAttribute("aria-pressed", "true");
  await section(page, "Bitácora");
  await choose(page, "Acción", "Creación");
  await expect(page.getByText("Centro de servicios", { exact: true })).toBeVisible();
  await expect(page.getByText("Guía de servicios", { exact: true })).toHaveCount(0);
  await page.getByLabel("Buscar entidad").fill("inexistente"); await expect(page.getByText(/No hay actividad para esta consulta/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Editar|Borrar|Publicar|Guardar|Exportar/ })).toHaveCount(0);
  await page.reload(); await expect(page.getByRole("heading", { name: "Resumen", exact: true })).toBeVisible();
  await section(page, "Mapas y áreas"); await expect(page.getByRole("combobox", { name: "Mapa de ejemplo" })).toContainText("Sede central");
  await section(page, "Módulos informativos"); await expect(page.getByLabel("Buscar módulos")).toHaveValue(""); await expect(page.getByLabel("Estado del módulo")).toHaveValue("Todos");
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  expect(apiRequests).toEqual([]);
});

test("mobile dialog supports keyboard, Escape and contextual focus", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 }); await page.goto("/preview/panel");
  const menu = page.getByRole("button", { name: "Menú", exact: true });
  await menu.focus(); await page.keyboard.press("Enter"); await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).not.toBeVisible(); await expect(menu).toBeFocused();
  await menu.click(); await page.getByRole("button", { name: "Empresa y cuenta", exact: true }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible(); await expect(page.getByRole("heading", { name: "Empresa y cuenta", exact: true })).toBeFocused();
  await expect(page.getByRole("definition").filter({ hasText: "admin@example.com" })).toBeVisible();
});

// Muestrea en cada frame el desplazamiento vertical de la sección activa y si hay una copia saliendo.
async function sampleTransition(page: Page, name: string) {
  await page.evaluate(() => {
    const state = window as unknown as { samples: { y: number; exiting: number }[]; sampling: boolean };
    state.samples = []; state.sampling = true;
    const start = performance.now();
    const tick = () => {
      const current = document.querySelector<HTMLElement>('[data-testid="panel-section"]');
      const transform = current ? getComputedStyle(current).transform : "none";
      state.samples.push({ y: transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42, exiting: document.querySelectorAll("main [inert]").length });
      if (performance.now() - start < 700) requestAnimationFrame(tick); else state.sampling = false;
    };
    requestAnimationFrame(tick);
  });
  await page.getByRole("button", { name, exact: true }).click();
  await page.waitForFunction(() => !(window as unknown as { sampling: boolean }).sampling);
  return page.evaluate(() => (window as unknown as { samples: { y: number; exiting: number }[] }).samples);
}

test("section change slides vertically following the menu order and settles in place", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/preview/panel");
  // los clics antes de hidratar no navegan
  await page.waitForLoadState("networkidle");

  const down = await sampleTransition(page, "Bitácora");
  expect(down.some((sample) => sample.y > 4)).toBe(true);
  expect(down.some((sample) => sample.exiting > 0)).toBe(true);
  await expect(page.getByRole("heading", { name: "Bitácora", level: 1 })).toBeFocused();
  await expect(page.getByTestId("panel-section")).toHaveCount(1);
  await expect(page.getByTestId("panel-section")).toHaveCSS("transform", "none");
  await expect(page.getByTestId("panel-section")).toHaveCSS("opacity", "1");
  await expect(page.locator("main [inert]")).toHaveCount(0);

  const up = await sampleTransition(page, "Resumen");
  expect(up.some((sample) => sample.y < -4)).toBe(true);
  await expect(page.getByTestId("panel-section")).toHaveCSS("transform", "none");
  await expect(page.getByRole("region", { name: "Resumen de organización" })).toBeVisible();
});

for (const width of [360, 768, 1440, 1920]) {
  test(`responsive panel at ${width}px has no overflow and keeps touch targets`, async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error" && /hydrat|server rendered/i.test(message.text())) errors.push(message.text()); });
    await page.setViewportSize({ width, height: 960 }); await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/preview/panel");
    for (const name of ["Resumen", "Mapas y áreas", "Módulos informativos", "Bitácora", "Empresa y cuenta"]) {
      if (name !== "Resumen") await section(page, name);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const tiny = await page.locator("main button, main input, main select, header button, header a, aside button").evaluateAll((items) => items.filter((item) => item.getClientRects().length && (item.getBoundingClientRect().height < 43 || item.getBoundingClientRect().width < 43)).map((item) => item.textContent));
      expect(tiny).toEqual([]);
      await expect(page.getByTestId("panel-section")).toHaveCSS("opacity", "1");
      await expect(page.getByTestId("panel-section")).toHaveCSS("transform", "none");
      if (name === "Mapas y áreas") {
        await expect(page.getByRole("region", { name: "Áreas del mapa" }).getByRole("article")).toHaveCount(4);
        await page.screenshot({ path: testInfo.outputPath(`panel-areas-${width}.png`), fullPage: true });
      }
    }
    await section(page, "Resumen");
    await page.screenshot({ path: testInfo.outputPath(`panel-${width}.png`), fullPage: true });
    expect(errors).toEqual([]);
  });
}

test("200 percent zoom equivalent and sidebar keyboard focus", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 720, height: 480 }); await page.goto("/preview/panel");
  await section(page, "Módulos informativos"); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("panel-200-percent.png"), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 960 });
  const maps = page.getByRole("button", { name: "Mapas y áreas", exact: true }); await maps.focus(); await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Mapas y áreas", exact: true })).toBeFocused();
  await maps.focus(); await expect(maps).toHaveCSS("outline-color", "rgb(164, 244, 207)");
});

test("anonymous panel remains protected even with preview parameters", async ({ page }) => {
  await page.goto("/panel?preview=true&demo=true"); await expect(page).toHaveURL("/iniciar-sesion");
  await expect(page.getByRole("heading", { name: "Resumen", exact: true })).toHaveCount(0);
});

test("brand tokens and rendered text contrast remain accessible", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 960 }); await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/preview/panel");
  expect(await page.evaluate(() => ["mint", "sage", "green", "forest", "deep"].map((token) => getComputedStyle(document.documentElement).getPropertyValue(`--${token}`).trim().toUpperCase()))).toEqual(["#A4F4CF", "#A9C2B6", "#688F7D", "#315C48", "#113323"]);
  const report: unknown[] = [];
  for (const name of ["Resumen", "Mapas y áreas", "Módulos informativos", "Bitácora", "Empresa y cuenta"]) {
    if (name !== "Resumen") await section(page, name);
    const audit = await page.evaluate(() => {
      const ctx = document.createElement("canvas").getContext("2d")!;
      function rgba(color: string) {
        ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1);
        return Array.from(ctx.getImageData(0, 0, 1, 1).data);
      }
      function background(element: Element | null): number[] {
        if (!element) return [255, 255, 255];
        const color = rgba(getComputedStyle(element).backgroundColor);
        const base = background(element.parentElement), alpha = color[3] / 255;
        return color.slice(0, 3).map((value, index) => value * alpha + base[index] * (1 - alpha));
      }
      function luminance(rgb: number[]) {
        const channels = rgb.slice(0, 3).map((value) => { const s = value / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
        return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
      }
      const failures: { text: string; ratio: number; expected: number }[] = [];
      let minimum = Infinity, checked = 0;
      for (const element of document.querySelectorAll("main *, aside *, header *")) {
        if (!(element instanceof HTMLElement) || !element.checkVisibility({ checkVisibilityCSS: true }) || !Array.from(element.childNodes).some((node) => node.nodeType === 3 && node.textContent?.trim())) continue;
        const style = getComputedStyle(element), a = luminance(rgba(style.color)), b = luminance(background(element));
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const size = parseFloat(style.fontSize), large = size >= 24 || (size >= 18.667 && parseInt(style.fontWeight) >= 700), expected = large ? 3 : 4.5;
        checked++; minimum = Math.min(minimum, ratio);
        if (ratio < expected) failures.push({ text: element.textContent!.slice(0, 80), ratio, expected });
      }
      return { failures, minimum, checked };
    });
    expect(audit.checked).toBeGreaterThan(10); expect(audit.failures).toEqual([]); report.push({ section: name, ...audit });
  }
  await testInfo.attach("text-contrast.json", { body: JSON.stringify(report, null, 2), contentType: "application/json" });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.locator("main h2").first().evaluate((element) => { element.textContent = "NombreExtensoDeOrganización".repeat(12); });
  await page.locator("main dd").nth(1).evaluate((element) => { element.textContent = "administracion".repeat(20) + "@example.com"; });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
