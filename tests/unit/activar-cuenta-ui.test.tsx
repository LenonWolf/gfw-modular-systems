// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithQueryClient as render } from "./query-test-utils";

const mocks = vi.hoisted(() => ({ replace: vi.fn(), fetch: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: React.ReactNode;
    href: string;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { ActivarCuentaForm } from "@/components/auth/activar-cuenta-form";
import { SOPORTE_CORREO } from "@/lib/site-info";

const respuesta = (status: number, cuerpo: unknown) =>
  Promise.resolve(
    new Response(JSON.stringify(cuerpo), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", mocks.fetch);
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
});

it("verifica la invitación, activa la cuenta y redirige al inicio de sesión", async () => {
  mocks.fetch
    .mockImplementationOnce(() =>
      respuesta(200, {
        valido: true,
        nombreAdmin: "Valeria Operación",
        empresa: "Empresa Demo",
      }),
    )
    .mockImplementationOnce(() => respuesta(200, { ok: true }));

  window.history.replaceState(null, "", "/activar-cuenta?token=token-invitacion");
  render(<ActivarCuentaForm token="token-invitacion" />);

  expect(await screen.findByText(/Hola Valeria Operación/)).toBeTruthy();
  expect(screen.getByText(/Empresa Demo/)).toBeTruthy();
  expect(window.location.pathname).toBe("/activar-cuenta");
  expect(window.location.search).toBe("");
  fireEvent.change(screen.getByLabelText("Nueva contraseña"), {
    target: { value: "GfwAccesoSeguro2026!" },
  });
  fireEvent.change(screen.getByLabelText("Confirmar contraseña"), {
    target: { value: "GfwAccesoSeguro2026!" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Activar cuenta" }));

  await waitFor(() => expect(mocks.fetch).toHaveBeenCalledTimes(2));
  const [url, init] = mocks.fetch.mock.calls[1] as [string, RequestInit];
  expect(url).toBe("/api/auth/activar-cuenta");
  expect(init.method).toBe("POST");
  expect(JSON.parse(String(init.body))).toEqual({
    token: "token-invitacion",
    nuevaContrasenia: "GfwAccesoSeguro2026!",
    confirmarContrasenia: "GfwAccesoSeguro2026!",
  });
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/iniciar-sesion"));
});

it("valida la coincidencia con Zod antes de enviar y enfoca el primer campo inválido", async () => {
  mocks.fetch.mockImplementationOnce(() =>
    respuesta(200, {
      valido: true,
      nombreAdmin: "Valeria Operación",
      empresa: "Empresa Demo",
    }),
  );
  render(<ActivarCuentaForm token="token-invitacion" />);
  await screen.findByText(/Hola Valeria Operación/);

  fireEvent.change(screen.getByLabelText("Nueva contraseña"), {
    target: { value: "GfwAccesoSeguro2026!" },
  });
  fireEvent.change(screen.getByLabelText("Confirmar contraseña"), {
    target: { value: "Otra frase segura 2026!" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Activar cuenta" }));

  expect(
    (await screen.findAllByText("Las contraseñas no coinciden.")).length,
  ).toBeGreaterThan(0);
  expect(mocks.fetch).toHaveBeenCalledTimes(1);
  expect(document.activeElement).toBe(
    screen.getByLabelText("Confirmar contraseña"),
  );
});

it("muestra un estado claro y enlaces de ayuda cuando la invitación no es válida", async () => {
  mocks.fetch.mockImplementationOnce(() => respuesta(200, { valido: false }));

  render(<ActivarCuentaForm token="token-vencido" />);

  expect(
    await screen.findByText(/Esta invitación no es válida, ya venció o ya fue utilizada/),
  ).toBeTruthy();
  expect(screen.getByRole("link", { name: /Ir a iniciar sesión/ }).getAttribute("href")).toBe(
    "/iniciar-sesion",
  );
  expect(screen.getByRole("link", { name: SOPORTE_CORREO }).getAttribute("href")).toBe(
    `mailto:${SOPORTE_CORREO}`,
  );
});

it("no consulta el servidor si falta el token", async () => {
  render(<ActivarCuentaForm token="" />);

  expect(
    await screen.findByText(/Esta invitación no es válida, ya venció o ya fue utilizada/),
  ).toBeTruthy();
  expect(mocks.fetch).not.toHaveBeenCalled();
});

it("pide confirmación antes de revelar ambas contraseñas", async () => {
  mocks.fetch.mockImplementationOnce(() =>
    respuesta(200, {
      valido: true,
      nombreAdmin: "Valeria Operación",
      empresa: "Empresa Demo",
    }),
  );
  render(<ActivarCuentaForm token="token-invitacion" />);

  await screen.findByText(/Hola Valeria Operación/);

  const nueva = screen.getByLabelText("Nueva contraseña") as HTMLInputElement;
  expect(nueva.type).toBe("password");
  fireEvent.click(screen.getByRole("button", { name: "Mostrar nueva contraseña" }));
  expect(nueva.type).toBe("password");
  expect(
    screen.getByRole("button", { name: "Confirmar mostrar nueva contraseña" }),
  ).toBeTruthy();
  expect(screen.getByRole("status").textContent).toMatch(/nadie esté viendo tu pantalla/);
  fireEvent.click(screen.getByRole("button", { name: "Confirmar mostrar nueva contraseña" }));
  expect(nueva.type).toBe("text");
  fireEvent.click(screen.getByRole("button", { name: "Ocultar nueva contraseña" }));
  expect(nueva.type).toBe("password");

  const confirmar = screen.getByLabelText("Confirmar contraseña") as HTMLInputElement;
  expect(confirmar.type).toBe("password");
  fireEvent.click(screen.getByRole("button", { name: "Mostrar confirmar contraseña" }));
  expect(confirmar.type).toBe("password");
  fireEvent.click(screen.getByRole("button", { name: "Confirmar mostrar confirmar contraseña" }));
  expect(confirmar.type).toBe("text");
});

it("muestra el error de la consulta y permite volver a comprobar sin recargar", async () => {
  mocks.fetch
    .mockImplementationOnce(() => respuesta(500, { error: "El servicio de invitaciones no responde." }))
    .mockImplementationOnce(() =>
      respuesta(200, { valido: true, nombreAdmin: "Valeria Operación", empresa: "Empresa Demo" }),
    );
  render(<ActivarCuentaForm token="token-invitacion" />);

  expect((await screen.findByRole("alert")).textContent).toBe("El servicio de invitaciones no responde.");
  fireEvent.click(screen.getByRole("button", { name: /Volver a comprobar/ }));

  expect(await screen.findByText(/Hola Valeria Operación/)).toBeTruthy();
  expect(mocks.fetch).toHaveBeenCalledTimes(2);
});
