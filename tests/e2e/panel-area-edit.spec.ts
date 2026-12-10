import { test, expect } from "@playwright/test";
import { iniciarSesion, requiereSesion } from "./session";

const mapId = "baee1f04-46db-4b96-8709-7140acd98a24";
const areaId = "aaee1f04-46db-4b96-8709-7140acd98a24";

// /mapa es una ruta privada: se entra con la cuenta de pruebas.
test.beforeEach(async ({ page }) => {
  requiereSesion();
  await iniciarSesion(page);
});

test("abre un área guardada sin borrador local, guarda solo sus detalles y permite volver al panel", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let saved = { idArea: areaId, idMapa: mapId, nombre: "Área J", descripcion: "Información guardada en la base", imagen: null, version: 4 };
  let writes = 0;
  await page.route(`**/api/mapas/${mapId}/areas/${areaId}`, async (route) => {
    if (route.request().method() === "PATCH") {
      const body = route.request().postDataJSON();
      expect(body.version).toBe(saved.version);
      expect(body).not.toHaveProperty("figuras");
      saved = { ...saved, nombre: body.nombre, descripcion: body.descripcion, imagen: body.imagen, version: saved.version + 1 }; writes++;
    }
    await route.fulfill({ json: saved });
  });
  await page.goto(`/mapa/areas/${areaId}?mapa=${mapId}`);
  await expect(page.getByLabel("Nombre del área")).toHaveValue("Área J");
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  await page.getByLabel("Nombre del área").fill("Área J actualizada");
  await page.getByLabel("Descripción").fill("Descripción completa actualizada");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Información guardada.");
  await expect(page.getByRole("link", { name: "Volver al panel" })).toHaveAttribute("href", `/panel?mapa=${mapId}&area=${areaId}`);
  await page.reload();
  await expect(page.getByLabel("Descripción")).toHaveValue("Descripción completa actualizada");
  expect(writes).toBe(1); expect(errors).toEqual([]);
});

test("conserva lo escrito ante un conflicto de versión y permite recargar", async ({ page }) => {
  await page.route(`**/api/mapas/${mapId}/areas/${areaId}`, async (route) => {
    if (route.request().method() === "PATCH") return route.fulfill({ status: 409, json: { error: "El mapa cambió. Recarga el área antes de guardar." } });
    return route.fulfill({ json: { idArea: areaId, idMapa: mapId, nombre: "Área J", descripcion: "Original", imagen: null, version: 4 } });
  });
  await page.goto(`/mapa/areas/${areaId}?mapa=${mapId}`);
  await page.getByLabel("Descripción").fill("Mi cambio sin guardar");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("El mapa cambió");
  await expect(page.getByLabel("Descripción")).toHaveValue("Mi cambio sin guardar");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Recargar área" }).click();
  await expect(page.getByLabel("Descripción")).toHaveValue("Original");
});
