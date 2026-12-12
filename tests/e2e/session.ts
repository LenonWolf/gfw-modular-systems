import { expect, test, type Page } from "@playwright/test";

// /panel y /mapa validan la sesión contra la base (credencialesActualizadasEn),
// así que no basta con firmar una cookie: se inicia sesión con una cuenta real
// de pruebas. Sin E2E_ADMIN_EMAIL y E2E_ADMIN_PASSWORD las pruebas se omiten.
export const credencialesDePrueba = {
  correo: process.env.E2E_ADMIN_EMAIL,
  contrasenia: process.env.E2E_ADMIN_PASSWORD,
};

export const motivoSinSesion =
  "Sin cuenta de pruebas: define E2E_ADMIN_EMAIL y E2E_ADMIN_PASSWORD (ver README, \"Pruebas de accesibilidad\").";

export function requiereSesion() {
  test.skip(!credencialesDePrueba.correo || !credencialesDePrueba.contrasenia, motivoSinSesion);
}

export async function iniciarSesion(page: Page) {
  await page.goto("/iniciar-sesion");
  await page.locator("#correoAdmin").fill(credencialesDePrueba.correo!);
  await page.locator("#contraseniaAdmin").fill(credencialesDePrueba.contrasenia!);
  await page.getByRole("button", { name: /Iniciar sesión/ }).click();
  await expect(page).toHaveURL(/\/panel/, { timeout: 20_000 });
}
