import { expect, test } from "@playwright/test";

test("consulta un mapa precargado sin APIs, escrituras ni controles de edición", async ({ page }) => {
  const apiRequests: string[] = [], writes: string[] = [], errors: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/")) apiRequests.push(request.url());
    if (!["GET", "HEAD"].includes(request.method())) writes.push(request.method());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/preview/mapa-visitante");
  await expect(page.getByRole("heading", { name: "Sede central" })).toBeVisible();
  const drawing = page.getByRole("group", { name: /Mapa Sede central/ });
  const before = await drawing.locator("polygon").first().getAttribute("points");
  await drawing.getByRole("button", { name: "Seleccionar área Recepción" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("img", { name: "Imagen de Recepción" })).toBeVisible();
  await expect(page.getByText(/Punto de bienvenida y orientación/)).toBeVisible();
  await page.getByRole("button", { name: /02.*Atención a visitantes/ }).click();
  await expect(page.getByText(/Consulta los servicios disponibles/)).toBeVisible();
  await expect(page.getByText(/Punto de bienvenida y orientación/)).toHaveCount(0);
  await page.getByRole("button", { name: "Acercar mapa" }).click();
  await expect(page.getByLabel("Nivel de zoom")).toHaveText("150%");
  await page.getByRole("region", { name: "Plano del recinto" }).focus();
  await page.keyboard.press("Delete");
  await page.getByRole("button", { name: "Ajustar mapa" }).click();
  await expect(page.getByLabel("Nivel de zoom")).toHaveText("100%");
  expect(await drawing.locator("polygon").first().getAttribute("points")).toBe(before);
  await expect(page.getByRole("button", { name: /guardar|editar|borrar|crear/i })).toHaveCount(0);
  await expect(page.locator('a[href*="/mapa"], form, input, textarea')).toHaveCount(0);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  expect(apiRequests).toEqual([]); expect(writes).toEqual([]); expect(errors).toEqual([]);
});

for (const width of [360, 1440]) {
  test(`visor responsive a ${width}px con foco, contraste y movimiento reducido`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/preview/mapa-visitante");
    await page.getByRole("button", { name: /01.*Recepción/ }).click();
    await expect(page.getByRole("img", { name: "Imagen de Recepción" })).toBeVisible();
    const close = page.getByRole("button", { name: /01.*Recepción/ });
    await page.keyboard.press("Tab");
    await close.focus(); await expect(close).toBeFocused();
    expect(await close.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
    await page.screenshot({ path: testInfo.outputPath(`visitor-map-${width}.png`), fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole("button", { name: "Acercar mapa" }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const tiny = await page.locator("main button").evaluateAll((items) => items.filter((item) => item.getClientRects().length && (item.getBoundingClientRect().height < 43 || item.getBoundingClientRect().width < 43)).map((item) => item.textContent));
    expect(tiny).toEqual([]);
    const failures = await page.evaluate(() => {
      const context = document.createElement("canvas").getContext("2d")!;
      function rgba(value: string) {
        context.clearRect(0, 0, 1, 1); context.fillStyle = value; context.fillRect(0, 0, 1, 1);
        return [...context.getImageData(0, 0, 1, 1).data];
      }
      function bg(el: Element | null): number[] {
        if (!el) return [255, 255, 255];
        const c = rgba(getComputedStyle(el).backgroundColor), base = bg(el.parentElement);
        return c.slice(0, 3).map((v, i) => v * c[3] / 255 + base[i] * (1 - c[3] / 255));
      }
      function luminance(values: number[]) {
        const c = values.slice(0, 3).map((v) => { const s = v / 255; return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4; });
        return c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
      }
      return [...document.querySelectorAll("main p, main h1, main h2, main h3, main button:not(:disabled), main output")].filter((el) => {
        if (!(el instanceof HTMLElement) || !el.checkVisibility({ checkVisibilityCSS: true })) return false;
        const style = getComputedStyle(el), a = luminance(rgba(style.color)), b = luminance(bg(el));
        const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
        const size = parseFloat(style.fontSize), large = size >= 24 || (size >= 18.667 && parseInt(style.fontWeight) >= 700);
        return ratio < (large ? 3 : 4.5);
      }).map((el) => el.textContent);
    });
    expect(failures).toEqual([]);
  });
}

test("un fallo de imagen conserva la descripción del área", async ({ page }) => {
  await page.route("**/maps/visitor-demo-area.svg", (route) => route.abort());
  await page.goto("/preview/mapa-visitante");
  await page.getByRole("button", { name: /01.*Recepción/ }).click();
  await expect(page.getByText("No se pudo cargar la imagen del área.")).toBeVisible();
  await expect(page.getByText(/Punto de bienvenida y orientación/)).toBeVisible();
});
