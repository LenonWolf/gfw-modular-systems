import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { test, expect, type BrowserContext, type Page } from "@playwright/test";

const BASE = "http://127.0.0.1:3000";

// el servidor de desarrollo lee el secreto de .env; aqui se firma la cookie igual que lo hace el servidor
function secreto(): string {
  const linea = readFileSync(".env", "utf8")
    .split(/\r?\n/)
    .find((l) => l.startsWith("RECUPERACION_HMAC_SECRET="));
  return (linea ?? "").split("=").slice(1).join("=").replace(/^"|"$/g, "");
}
function cookieFlujo(): string {
  const cuerpo = Buffer.from(
    JSON.stringify({ f: "flujo-e2e", c: "admin@empresa.mx", m: "a***@empresa.mx", exp: Date.now() + 600_000 }),
  ).toString("base64url");
  return `${cuerpo}.${createHmac("sha256", secreto()).update(`cookie:${cuerpo}`).digest("hex")}`;
}
const poner = (context: BrowserContext, name: string, value: string) =>
  context.addCookies([{ name, value, url: BASE, httpOnly: true, sameSite: "Strict" }]);

const json = (status: number, cuerpo: unknown) => ({
  status,
  contentType: "application/json",
  body: JSON.stringify(cuerpo),
});

test.beforeEach(async ({ page }) => {
  // sin sesion y sin llamar al servicio de autenticacion real
  await page.route("**/api/auth/session", (route) => route.fulfill({ contentType: "application/json", body: "null" }));
  await page.route("**/api/auth/providers", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({}) }),
  );
});

test("Log-In enlaza a la recuperacion de contraseña", async ({ page }) => {
  await page.goto("/iniciar-sesion");
  await page.getByRole("link", { name: "¿Olvidaste tu contraseña?" }).click();
  await expect(page).toHaveURL(/\/recuperar-contrasena$/);
  await expect(page.getByRole("heading", { name: /¿Olvidaste tu contraseña\?/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Volver a iniciar sesión" })).toBeVisible();
});

test("las pantallas intermedias redirigen cuando no hay flujo activo", async ({ page }) => {
  await page.goto("/recuperar-contrasena/verificar");
  await expect(page).toHaveURL(/\/recuperar-contrasena$/);
  await page.goto("/recuperar-contrasena/nueva");
  await expect(page).toHaveURL(/\/recuperar-contrasena$/);
});

test("la solicitud valida el correo y continua a la verificacion", async ({ page, context }) => {
  let llamadas = 0;
  await page.route("**/api/auth/recuperacion/solicitar", async (route) => {
    llamadas++;
    await poner(context, "gfw_rec", cookieFlujo());
    await route.fulfill(json(202, { ok: true }));
  });
  await page.goto("/recuperar-contrasena");
  const enviar = page.getByRole("button", { name: /Enviar código/ });

  await enviar.click();
  await expect(page.getByText("Ingresa el correo de tu cuenta.")).toBeVisible();
  await page.getByLabel("Correo de tu cuenta").fill("no-es-correo");
  await enviar.click();
  await expect(page.getByText(/Revisa tu correo/)).toBeVisible();
  expect(llamadas).toBe(0);

  await page.getByLabel("Correo de tu cuenta").fill("admin@empresa.mx");
  await enviar.click();
  await expect(page).toHaveURL(/\/recuperar-contrasena\/verificar$/);
  expect(llamadas).toBe(1);
  await expect(page.getByText("a***@empresa.mx")).toBeVisible();
});

test("verificar el codigo con teclado: error, reenvio bloqueado y avance", async ({ page, context }) => {
  await poner(context, "gfw_rec", cookieFlujo());
  let intento = 0;
  await page.route("**/api/auth/recuperacion/verificar", async (route) => {
    intento++;
    if (intento === 1) return route.fulfill(json(400, { error: "Código incorrecto o vencido", agotado: false }));
    await poner(context, "gfw_rec_token", "token-e2e");
    return route.fulfill(json(200, { ok: true }));
  });

  await page.goto("/recuperar-contrasena/verificar");
  await expect(page.getByRole("heading", { level: 1, name: "Verifica tu identidad" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Reenviar en \d:\d\d/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Verificar" })).toBeDisabled();
  await expect(page.getByText(/no tengo acceso|ya no tienes acceso/i)).toHaveCount(0);

  await page.locator("#codigo-verificacion").focus();
  await page.keyboard.type("123456");
  await page.keyboard.press("Enter");
  await expect(page.locator("#codigo-error")).toContainText("Código incorrecto o vencido");

  await page.locator("#codigo-verificacion").focus();
  await page.keyboard.type("654321");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/recuperar-contrasena\/nueva$/);
});

test("el panel de soporte muestra el correo oficial y se cierra con Escape", async ({ page, context }) => {
  await poner(context, "gfw_rec", cookieFlujo());
  await page.goto("/recuperar-contrasena/verificar");
  const boton = page.getByRole("button", { name: "Contactar soporte" });
  await expect(boton).toHaveAttribute("aria-expanded", "false");
  await boton.click();
  await expect(boton).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("link", { name: "soporte.gfw@gmail.com" })).toHaveAttribute(
    "href",
    "mailto:soporte.gfw@gmail.com",
  );
  await expect(page.getByText(/Para consultas sobre tu cuenta/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(boton).toHaveAttribute("aria-expanded", "false");
  await expect(boton).toBeFocused();
});

test("nueva contraseña: valida y regresa a Log-In con el aviso", async ({ page, context }) => {
  await poner(context, "gfw_rec_token", "token-e2e");
  await page.route("**/api/auth/recuperacion/restablecer", (route) => route.fulfill(json(200, { ok: true })));
  await page.goto("/recuperar-contrasena/nueva");
  // el servidor de desarrollo puede recargar la página justo después de abrirla; se espera
  // a que termine y a que el formulario esté hidratado para no escribir en el DOM anterior
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: /Guardar contraseña/ })).toBeEnabled();
  await page.locator("#nuevaContrasenia").fill("corta");
  await page.locator("#confirmarContrasenia").fill("otra");
  await page.getByRole("button", { name: /Guardar contraseña/ }).click();
  await expect(page.getByText("Usa al menos 15 caracteres.").first()).toBeVisible();
  await expect(page.getByText("Las contraseñas no coinciden.").first()).toBeVisible();

  const clave = "Una frase nueva de prueba 1!";
  await page.locator("#nuevaContrasenia").fill(clave);
  await page.locator("#confirmarContrasenia").fill(clave);
  await page.getByRole("button", { name: /Guardar contraseña/ }).click();
  await expect(page).toHaveURL(/\/iniciar-sesion\?recuperada=1$/);
  await expect(page.getByText("Contraseña actualizada")).toBeVisible();
});

test("los pies de pagina enlazan el aviso y las condiciones", async ({ page }) => {
  for (const ruta of ["/", "/iniciar-sesion", "/registro", "/recuperar-contrasena"]) {
    await page.goto(ruta);
    const pie = page.locator("footer").first();
    await expect(pie.getByRole("link", { name: "Aviso de privacidad" })).toHaveAttribute("href", "/aviso-de-privacidad");
    await expect(pie.getByRole("link", { name: "Condiciones de uso" })).toHaveAttribute("href", "/condiciones-de-uso");
  }
});

test("leer los documentos desde Sign-Up no pierde los datos capturados", async ({ page, context }) => {
  await page.goto("/registro");
  await page.locator("#razonSocial").fill("Empresa de prueba");
  await page.locator("#correoEmp").fill("demo@example.com");
  await page.locator("#rfc").fill("ABC200101AB1");
  await page.locator("#giro").fill("Consultoría");
  await page.locator("#estadoEmp").selectOption("16");
  await page.locator("#municipioEmp").selectOption("16053");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.locator("#nombreAdmin").fill("María Ejemplo");

  const [documento] = await Promise.all([
    context.waitForEvent("page"),
    page.getByRole("link", { name: /Aviso de Privacidad/ }).click(),
  ]);
  await documento.waitForLoadState();
  await expect(documento.getByRole("heading", { level: 1, name: "Aviso de privacidad" })).toBeVisible();
  await expect(page.locator("#nombreAdmin")).toHaveValue("María Ejemplo");
});

test.describe("documentos legales en movil", () => {
  test.use({ viewport: { width: 360, height: 740 } });
  for (const ruta of ["/aviso-de-privacidad", "/condiciones-de-uso"]) {
    test(`${ruta} se lee sin desplazamiento horizontal y el indice funciona`, async ({ page }: { page: Page }) => {
      await page.goto(ruta);
      const desborda = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      expect(desborda).toBe(false);
      const primero = page.getByRole("navigation", { name: "Contenido del documento" }).getByRole("link").first();
      const destino = (await primero.getAttribute("href"))!;
      await primero.click();
      await expect(page).toHaveURL(new RegExp(`${destino}$`));
      await expect(page.locator(destino)).toBeInViewport();
    });
  }
});
