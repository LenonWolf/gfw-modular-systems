// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { renderWithQueryClient } from "./query-test-utils";

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("next-auth/react", () => ({ signIn: vi.fn(), getSession: vi.fn(), signOut: vi.fn() }));

import PrivacyNoticePage from "@/app/aviso-de-privacidad/page";
import TermsPage from "@/app/condiciones-de-uso/page";
import Home from "@/app/page";
import { AuthShell } from "@/components/onboarding/visuals";
import { LegalLinks } from "@/components/legal/legal-links";
import { SOPORTE_CORREO } from "@/lib/site-info";

afterEach(cleanup);

const idsDelIndice = () =>
  within(screen.getByRole("navigation", { name: "Contenido del documento" }))
    .getAllByRole("link")
    .map((enlace) => enlace.getAttribute("href")!.slice(1));

it("el aviso de privacidad cubre el contenido minimo y nombra al responsable", () => {
  render(<PrivacyNoticePage />);
  expect(screen.getByRole("heading", { level: 1, name: "Aviso de privacidad" })).toBeTruthy();
  for (const titulo of [
    /Responsable del tratamiento/,
    /Datos personales que recabamos/,
    /Finalidades/,
    /Encargados y transferencias/,
    /Derechos ARCO/,
    /Cookies/,
    /Cambios a este aviso/,
  ]) {
    expect(screen.getByRole("heading", { level: 2, name: titulo })).toBeTruthy();
  }
  expect(screen.getByText(/Última actualización/)).toBeTruthy();
  expect(screen.getAllByText(/Instituto Tecnológico de Morelia/).length).toBeGreaterThan(0);
  expect(screen.getAllByText(SOPORTE_CORREO).length).toBeGreaterThan(0);
  expect(screen.getByText(/Por confirmar/)).toBeTruthy();
});

it("el aviso lista los datos que el sistema realmente guarda", () => {
  render(<PrivacyNoticePage />);
  const texto = document.body.textContent ?? "";
  for (const dato of [/RFC/, /correo/i, /logo/, /hash/, /bitácora/, /dirección IP/, /gfw_rec/, /Supabase/, /Vercel/, /Brevo/]) {
    expect(texto).toMatch(dato);
  }
});

it("las condiciones de uso cubren los apartados requeridos", () => {
  render(<TermsPage />);
  expect(screen.getByRole("heading", { level: 1, name: "Condiciones de uso" })).toBeTruthy();
  for (const titulo of [
    /Objeto del servicio/,
    /Cuentas y responsabilidad/,
    /Uso aceptable/,
    /Contenido de la empresa/,
    /carácter académico/,
    /Propiedad intelectual/,
    /Suspensión/,
    /Limitación de responsabilidad/,
    /Ley aplicable y jurisdicción/,
    /Contacto/,
  ]) {
    expect(screen.getByRole("heading", { level: 2, name: titulo })).toBeTruthy();
  }
  expect(screen.getByText(/Morelia, Michoacán/)).toBeTruthy();
});

it.each([
  ["aviso de privacidad", PrivacyNoticePage],
  ["condiciones de uso", TermsPage],
])("el indice del %s apunta a secciones existentes y es navegable", (_nombre, Pagina) => {
  render(<Pagina />);
  const ids = idsDelIndice();
  expect(ids.length).toBeGreaterThan(5);
  for (const id of ids) expect(document.getElementById(id)).not.toBeNull();
  expect(new Set(ids).size).toBe(ids.length);
});

it("cada documento enlaza al otro y vuelve al inicio", () => {
  render(<PrivacyNoticePage />);
  expect(screen.getAllByRole("link", { name: "Condiciones de uso" }).length).toBeGreaterThan(0);
  expect(screen.getByRole("link", { name: /Volver al inicio/ }).getAttribute("href")).toBe("/");
});

it("el pie de Welcome y el de AuthShell enlazan ambos documentos", () => {
  const welcome = render(<Home />);
  const pie = welcome.container.querySelector("footer")!;
  expect(within(pie).getByRole("link", { name: "Aviso de privacidad" }).getAttribute("href")).toBe("/aviso-de-privacidad");
  expect(within(pie).getByRole("link", { name: "Condiciones de uso" }).getAttribute("href")).toBe("/condiciones-de-uso");
  cleanup();

  const auth = render(<AuthShell><p>contenido</p></AuthShell>);
  const pieAuth = auth.container.querySelector("footer")!;
  expect(within(pieAuth).getByRole("link", { name: "Aviso de privacidad" })).toBeTruthy();
  expect(within(pieAuth).getByRole("link", { name: "Condiciones de uso" })).toBeTruthy();
});

it("los enlaces legales de los pies miden al menos 44 px de alto", () => {
  render(<LegalLinks />);
  for (const enlace of screen.getAllByRole("link")) expect(enlace.className).toContain("min-h-11");
});

it("Sign-Up muestra el aviso de aceptacion solo en el paso de la cuenta, con enlaces en pestaña nueva", async () => {
  const { RegistrationForm } = await import("@/components/onboarding/forms");
  const { fireEvent } = await import("@testing-library/react");
  renderWithQueryClient(<RegistrationForm />);
  expect(screen.queryByText(/Al crear tu cuenta aceptas/)).toBeNull();

  const cambiar = (etiqueta: string, valor: string) =>
    fireEvent.change(screen.getByLabelText(etiqueta, { exact: true }), { target: { value: valor } });
  cambiar("Razón social", "Empresa QA");
  cambiar("Correo empresarial", "company@example.com");
  cambiar("RFC", "ABC200101AB1");
  cambiar("Giro de la empresa", "Consultoría");
  cambiar("Estado", "16");
  cambiar("Municipio o alcaldía", "16053");
  fireEvent.click(screen.getByRole("button", { name: "Continuar" }));

  expect(await screen.findByText(/Al crear tu cuenta aceptas/)).toBeTruthy();
  // es solo informativo: no agrega casillas de aceptacion
  expect(screen.queryByRole("checkbox")).toBeNull();
  for (const [nombre, destino] of [
    [/Condiciones de Uso/, "/condiciones-de-uso"],
    [/Aviso de Privacidad/, "/aviso-de-privacidad"],
  ] as const) {
    const enlace = screen.getByRole("link", { name: nombre });
    expect(enlace.getAttribute("href")).toBe(destino);
    expect(enlace.getAttribute("target")).toBe("_blank");
    expect(enlace.getAttribute("rel")).toContain("noopener");
    expect(enlace.textContent).toContain("se abre en una pestaña nueva");
    expect(enlace.className).toContain("min-h-11");
  }
});

it("no muestra error de municipio mientras el estado está vacío y el campo deshabilitado", async () => {
  const { RegistrationForm } = await import("@/components/onboarding/forms");
  const { fireEvent } = await import("@testing-library/react");
  renderWithQueryClient(<RegistrationForm />);

  fireEvent.click(screen.getByRole("button", { name: "Continuar" }));

  const municipio = await screen.findByLabelText("Municipio o alcaldía") as HTMLSelectElement;
  expect(municipio.disabled).toBe(true);
  expect(municipio.getAttribute("aria-invalid")).not.toBe("true");
  expect(screen.queryByText("Selecciona un municipio o alcaldía.")).toBeNull();
  expect(screen.queryByText("Selecciona un municipio del estado indicado.")).toBeNull();
});
