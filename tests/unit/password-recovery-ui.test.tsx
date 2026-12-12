// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithQueryClient as render } from "./query-test-utils";

const mocks = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), fetch: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace, refresh: mocks.refresh }),
}));
vi.mock("next-auth/react", () => ({ signIn: vi.fn(), getSession: vi.fn(), signOut: vi.fn() }));
vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

import { VerifyCodeForm } from "@/components/password-recovery/verify-code-form";
import { RequestForm } from "@/components/password-recovery/request-form";
import { NewPasswordForm } from "@/components/password-recovery/new-password-form";
import { LoginForm } from "@/components/onboarding/forms";
import { SOPORTE_CORREO } from "@/lib/site-info";

const respuesta = (status: number, cuerpo: unknown) =>
  Promise.resolve(new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } }));
const originalElementFromPoint = document.elementFromPoint;

beforeEach(() => {
  vi.clearAllMocks();
  if (!originalElementFromPoint) {
    Object.defineProperty(document, "elementFromPoint", {
      configurable: true,
      value: () => document.body,
    });
  }
  vi.stubGlobal("fetch", mocks.fetch);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  mocks.fetch.mockImplementation(() => respuesta(200, { ok: true }));
});
afterEach(() => {
  cleanup();
  if (!originalElementFromPoint) {
    Reflect.deleteProperty(document, "elementFromPoint");
  }
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const escribirCodigo = (valor: string) =>
  fireEvent.change(document.getElementById("codigo-verificacion") as HTMLInputElement, { target: { value: valor } });

it("la pantalla de verificacion muestra el correo enmascarado y no ofrece 'no tengo acceso'", () => {
  render(<VerifyCodeForm maskedEmail="a***@empresa.mx" />);
  expect(screen.getByText("a***@empresa.mx")).toBeTruthy();
  expect(screen.getByRole("heading", { name: /Verifica tu identidad/ })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Cambiar correo" }).getAttribute("href")).toBe("/recuperar-contrasena");
  expect(screen.queryByText(/no tengo acceso|no tienes acceso|ya no tienes/i)).toBeNull();
  expect(screen.getByRole("button", { name: "Contactar soporte" })).toBeTruthy();
  expect((screen.getByRole("button", { name: "Verificar" }) as HTMLButtonElement).disabled).toBe(true);
  // botón de la biblioteca: deshabilitado de verdad y con borde sólido (no se comunica solo con un borde punteado)
  const reenviar = screen.getByRole("button", { name: /Reenviar en/ }) as HTMLButtonElement;
  expect(reenviar.disabled).toBe(true);
  expect(reenviar.style.border).toContain("solid");
});

it("solo permite reenviar tras la espera y la muestra como cuenta regresiva", () => {
  vi.useFakeTimers();
  render(<VerifyCodeForm maskedEmail="a***@empresa.mx" />);
  const boton = screen.getByRole("button", { name: /Reenviar en 1:00/ }) as HTMLButtonElement;
  expect(boton.disabled).toBe(true);
  expect(mocks.fetch).not.toHaveBeenCalled();
});

it("reenvia el codigo sin enviar el correo (el servidor lo toma de la cookie)", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  mocks.fetch.mockImplementation(() => respuesta(202, { ok: true }));
  render(<VerifyCodeForm maskedEmail="a***@empresa.mx" />);
  // cada segundo se programa tras renderizar, por eso se avanza de uno en uno dentro de act
  for (let i = 0; i < 61; i++) await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  const boton = await screen.findByRole("button", { name: "Reenviar código" });
  fireEvent.click(boton);
  await waitFor(() => expect(mocks.fetch).toHaveBeenCalledTimes(1));
  const [url, init] = mocks.fetch.mock.calls[0];
  expect(url).toBe("/api/auth/recuperacion/solicitar");
  expect(JSON.parse(init.body)).toEqual({});
  await screen.findByRole("button", { name: /Reenviar en 1:00/ });
});

it("el panel de soporte ofrece el correo oficial como enlace y se cierra con Escape", () => {
  render(<VerifyCodeForm maskedEmail="a***@empresa.mx" />);
  const boton = screen.getByRole("button", { name: "Contactar soporte" });
  expect(boton.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("link", { name: SOPORTE_CORREO })).toBeNull();

  fireEvent.click(boton);
  expect(boton.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("link", { name: SOPORTE_CORREO }).getAttribute("href")).toBe(
    `mailto:${SOPORTE_CORREO}`,
  );
  expect(screen.getByText(/Para consultas sobre tu cuenta/)).toBeTruthy();

  boton.focus();
  fireEvent.keyDown(boton, { key: "Escape" });
  expect(boton.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("link", { name: SOPORTE_CORREO })).toBeNull();
  expect(document.activeElement).toBe(boton);
});

it("verifica el codigo y continua a la nueva contraseña", async () => {
  render(<VerifyCodeForm maskedEmail="a***@empresa.mx" />);
  escribirCodigo("123456");
  const verificar = screen.getByRole("button", { name: "Verificar" }) as HTMLButtonElement;
  await waitFor(() => expect(verificar.disabled).toBe(false));
  fireEvent.click(verificar);
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/recuperar-contrasena/nueva"));
  const [url, init] = mocks.fetch.mock.calls[0];
  expect(url).toBe("/api/auth/recuperacion/verificar");
  expect(JSON.parse(init.body)).toEqual({ codigo: "123456" });
});

it("muestra un error accesible con texto cuando el codigo es incorrecto", async () => {
  mocks.fetch.mockImplementation(() => respuesta(400, { error: "Código incorrecto o vencido", agotado: false }));
  render(<VerifyCodeForm maskedEmail="a***@empresa.mx" />);
  escribirCodigo("123456");
  const verificar = screen.getByRole("button", { name: "Verificar" }) as HTMLButtonElement;
  await waitFor(() => expect(verificar.disabled).toBe(false));
  fireEvent.click(verificar);
  const alerta = await screen.findByRole("alert");
  expect(alerta.textContent).toContain("Código incorrecto o vencido");
  expect(mocks.replace).not.toHaveBeenCalled();
});

it("deshabilita la verificacion cuando se agotan los intentos", async () => {
  mocks.fetch.mockImplementation(() =>
    respuesta(400, { error: "Se agotaron los intentos. Solicita un código nuevo.", agotado: true }),
  );
  render(<VerifyCodeForm maskedEmail="a***@empresa.mx" />);
  escribirCodigo("123456");
  const verificar = screen.getByRole("button", { name: "Verificar" }) as HTMLButtonElement;
  await waitFor(() => expect(verificar.disabled).toBe(false));
  fireEvent.click(verificar);
  await screen.findByText(/Se agotaron los intentos/);
  expect(verificar.disabled).toBe(true);
});

it("la solicitud valida el correo antes de llamar a la API", async () => {
  render(<RequestForm />);
  fireEvent.click(screen.getByRole("button", { name: /Enviar código/ }));
  await screen.findByText("Ingresa el correo de tu cuenta.");
  fireEvent.change(screen.getByLabelText("Correo de tu cuenta"), { target: { value: "no-es-correo" } });
  fireEvent.click(screen.getByRole("button", { name: /Enviar código/ }));
  await screen.findByText(/Revisa tu correo/);
  expect(mocks.fetch).not.toHaveBeenCalled();
});

it("la solicitud envia el correo y continua a la verificacion", async () => {
  mocks.fetch.mockImplementation(() => respuesta(202, { ok: true }));
  render(<RequestForm />);
  fireEvent.change(screen.getByLabelText("Correo de tu cuenta"), { target: { value: "admin@empresa.mx" } });
  fireEvent.click(screen.getByRole("button", { name: /Enviar código/ }));
  await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/recuperar-contrasena/verificar"));
  expect(JSON.parse(mocks.fetch.mock.calls[0][1].body)).toEqual({ correoAdmin: "admin@empresa.mx" });
});

it("la nueva contraseña exige coincidencia y cumple las reglas del registro", async () => {
  render(<NewPasswordForm />);
  expect(screen.getByText("Usa al menos 15 caracteres.")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Nueva contraseña", { exact: true }), { target: { value: "corta" } });
  fireEvent.change(screen.getByLabelText("Confirmar contraseña"), { target: { value: "otra" } });
  const submitButton = screen.getByRole("button", { name: /Guardar contraseña/ }) as HTMLButtonElement;
  await waitFor(() => expect(submitButton.disabled).toBe(false));
  fireEvent.click(submitButton);
  expect((await screen.findByRole("alert")).textContent).toContain("Usa al menos 15 caracteres.");
  expect(screen.getByText("Las contraseñas no coinciden.")).toBeTruthy();
  expect(mocks.fetch).not.toHaveBeenCalled();
});

it("guarda la contraseña nueva y dirige a Log-In con el aviso", async () => {
  const clave = "Una frase nueva de prueba 1!";
  render(<NewPasswordForm />);
  fireEvent.change(screen.getByLabelText("Nueva contraseña", { exact: true }), { target: { value: clave } });
  fireEvent.change(screen.getByLabelText("Confirmar contraseña"), { target: { value: clave } });
  fireEvent.click(screen.getByRole("button", { name: /Guardar contraseña/ }));
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/iniciar-sesion?recuperada=1"));
  expect(JSON.parse(mocks.fetch.mock.calls[0][1].body)).toEqual({ contrasenia: clave, confirmarContrasenia: clave });
});

it("señala el campo cuando la contraseña es igual a la actual sin pedir otro codigo", async () => {
  mocks.fetch.mockImplementation(() => respuesta(400, { error: "Datos inválidos", campos: ["contrasenia"], motivo: "igual" }));
  const clave = "Una frase nueva de prueba 1!";
  render(<NewPasswordForm />);
  fireEvent.change(screen.getByLabelText("Nueva contraseña", { exact: true }), { target: { value: clave } });
  fireEvent.change(screen.getByLabelText("Confirmar contraseña"), { target: { value: clave } });
  fireEvent.click(screen.getByRole("button", { name: /Guardar contraseña/ }));
  await screen.findAllByText("Elige una contraseña diferente de la actual.");
  expect(mocks.replace).not.toHaveBeenCalled();
});

it("Log-In ofrece el enlace de recuperacion y muestra el aviso tras restablecer", () => {
  const { rerender } = render(<LoginForm />);
  const enlace = screen.getByRole("link", { name: "¿Olvidaste tu contraseña?" });
  expect(enlace.getAttribute("href")).toBe("/recuperar-contrasena");
  expect(screen.queryByText("Contraseña actualizada")).toBeNull();
  rerender(<LoginForm passwordReset />);
  expect(screen.getByText("Contraseña actualizada")).toBeTruthy();
});

it("al corregir la confirmación el error desaparece sin esperar a que el campo pierda el foco", async () => {
  render(<NewPasswordForm />);
  const nueva = screen.getByLabelText("Nueva contraseña", { exact: true });
  const confirmar = screen.getByLabelText("Confirmar contraseña");
  fireEvent.change(nueva, { target: { value: "corta" } });
  fireEvent.change(confirmar, { target: { value: "otra" } });
  const submitButton = screen.getByRole("button", { name: /Guardar contraseña/ }) as HTMLButtonElement;
  await waitFor(() => expect(submitButton.disabled).toBe(false));
  fireEvent.click(submitButton);
  await screen.findAllByText("Las contraseñas no coinciden.");

  const clave = "Una frase nueva de prueba 1!";
  // como en el navegador: escribir en un campo y pasar al siguiente dispara blur
  fireEvent.focus(nueva);
  fireEvent.change(nueva, { target: { value: clave } });
  fireEvent.blur(nueva);
  fireEvent.focus(confirmar);
  fireEvent.change(confirmar, { target: { value: clave } });
  // sin blur: si el error siguiera visible, al pulsar Guardar el botón se movería bajo el puntero
  await waitFor(() => expect(screen.queryByText("Las contraseñas no coinciden.")).toBeNull());
});

it("el botón de envío no roba el foco al presionarlo, para que validar el campo activo no lo mueva bajo el puntero", () => {
  render(<NewPasswordForm />);
  const confirmar = screen.getByLabelText("Confirmar contraseña");
  confirmar.focus();
  const guardar = screen.getByRole("button", { name: /Guardar contraseña/ });
  // fireEvent devuelve false cuando el manejador llamó preventDefault
  expect(fireEvent.mouseDown(guardar)).toBe(false);
  expect(document.activeElement).toBe(confirmar);
});
