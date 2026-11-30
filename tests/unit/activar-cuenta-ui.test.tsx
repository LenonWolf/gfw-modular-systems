// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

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

  render(<ActivarCuentaForm token="token-invitacion" />);

  expect(await screen.findByText(/Hola Valeria Operación/)).toBeTruthy();
  expect(screen.getByText(/Empresa Demo/)).toBeTruthy();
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
