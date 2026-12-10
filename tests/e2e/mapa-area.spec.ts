import { expect, test } from "@playwright/test";
import { iniciarSesion, requiereSesion } from "./session";

const area = {
  id: "area-e2e",
  name: "Recepción E2E",
  description: "Descripción inicial del área.",
  imageDataUrl: null,
  shape: {
    kind: "square",
    points: [120, 120, 240, 120, 240, 240, 120, 240],
  },
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
};

// /mapa es una ruta privada: se entra con la cuenta de pruebas.
test.beforeEach(async ({ page }) => {
  requiereSesion();
  await iniciarSesion(page);
});

test("area page reads and saves local information with a session", async ({
  page,
}) => {
  await page.addInitScript((record) => {
    localStorage.setItem("gfw:areas:v1", JSON.stringify([record]));
  }, area);

  await page.goto(`/mapa/areas/${area.id}`);

  await expect(
    page.getByRole("heading", { name: area.name, exact: true })
  ).toBeVisible();
  await expect(page.getByText("Sin imagen del recinto")).toBeVisible();
  await expect(page.locator('[data-compass="rose"]')).toHaveCount(1);

  await page
    .getByLabel("Descripción")
    .fill("Información actualizada desde la página pública.");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "guardada" })).toBeVisible();

  const stored = await page.evaluate(() => {
    const value = localStorage.getItem("gfw:areas:v1");
    return value ? JSON.parse(value)[0].description : null;
  });
  expect(stored).toBe("Información actualizada desde la página pública.");

  await page.getByRole("link", { name: /Volver al mapa/ }).click();
  await expect(page).toHaveURL("/mapa");
});
