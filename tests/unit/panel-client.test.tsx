// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import Link from "next/link";
import { CompanyLogo } from "@/components/onboarding/session-actions";
import { CompanyPanel } from "@/components/panel/company-panel";
import { demoResources, previewIdentity, type PanelResources } from "@/components/panel/panel-data";

afterEach(cleanup);
vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
HTMLDialogElement.prototype.close = vi.fn();
function panel(resources: PanelResources) {
  return render(<CompanyPanel identity={previewIdentity} resources={resources} preview sessionAction={<Link href="/">Volver al inicio</Link>} companyLogo={<span>OE</span>} />);
}
it("handles entirely empty resources without inventing indicators or events", () => {
  panel({ maps: [], areas: [], modules: [], events: [] });
  expect(screen.getAllByText("00")).toHaveLength(3);
  expect(screen.getByText("No hay mapas de ejemplo disponibles.")).toBeTruthy();
  expect(screen.getByText("No hay actividad de ejemplo para esta consulta.")).toBeTruthy();
});
it("renders HTML-like module content as inert text", () => {
  const hostile = '<img src=x onerror="alert(1)"><script>alert(2)</script>';
  panel({ ...demoResources, modules: [{ ...demoResources.modules[0], content: hostile }] });
  fireEvent.click(screen.getByRole("button", { name: /Módulos informativos/ }));
  fireEvent.click(screen.getByRole("button", { name: /Bienvenida al recinto/ }));
  expect(screen.getByText(hostile)).toBeTruthy(); expect(document.querySelector("script")).toBeNull(); expect(document.querySelector("img")).toBeNull();
});

it("places the session action at the bottom of the sidebar and mobile menu, not in the header", () => {
  render(<CompanyPanel identity={previewIdentity} resources={demoResources} sessionAction={<button type="button">Cerrar sesión</button>} companyLogo={<span>OE</span>} />);
  expect(within(screen.getByRole("banner")).queryByRole("button", { name: "Cerrar sesión" })).toBeNull();
  expect(within(screen.getByRole("complementary")).getByRole("button", { name: "Cerrar sesión" })).toBeTruthy();
  expect(document.querySelector("dialog")?.textContent).toContain("Cerrar sesión");
});

it("shows long identity text and falls back to initials after a private logo fails", () => {
  const company = "Una organización con un nombre extenso ".repeat(8).trim();
  const email = "administracion".repeat(18) + "@example.com";
  render(<CompanyPanel identity={{ ...previewIdentity, company, email }} resources={demoResources} sessionAction={<span>Acción de sesión</span>} companyLogo={<CompanyLogo name={company} available />} />);
  fireEvent.click(screen.getByRole("button", { name: "Empresa y cuenta" }));
  expect(screen.getByText(email)).toBeTruthy();
  fireEvent.error(screen.getByRole("img", { name: `Logo de ${company}` }));
  expect(screen.getByLabelText(`Identidad de ${company}`)).toBeTruthy();
});

it("el logo del panel lleva al panel y no a la pagina de bienvenida", () => {
  render(<CompanyPanel identity={previewIdentity} resources={demoResources} sessionAction={<Link href="/">Cerrar</Link>} companyLogo={<span>OE</span>} />);
  const logo = screen.getByRole("link", { name: "GFW Modular Systems, ir al panel" });
  expect(logo.getAttribute("href")).toBe("/panel");
  expect(screen.queryByRole("link", { name: "GFW Modular Systems, inicio" })).toBeNull();
});

it("el logo regresa a la seccion Resumen aunque se este en otra", () => {
  render(<CompanyPanel identity={previewIdentity} resources={demoResources} sessionAction={<Link href="/">Cerrar</Link>} companyLogo={<span>OE</span>} />);
  fireEvent.click(screen.getAllByRole("button", { name: /Bit[aá]cora/ })[0]);
  expect(screen.getByRole("heading", { level: 1, name: /Bit[aá]cora/ })).toBeTruthy();
  const logo = screen.getByRole("link", { name: "GFW Modular Systems, ir al panel" });
  logo.addEventListener("click", (e) => e.preventDefault()); // jsdom no implementa la navegacion real
  fireEvent.click(logo);
  expect(screen.getByRole("heading", { level: 1, name: "Resumen" })).toBeTruthy();
});

it("en la demostracion el logo se queda en la demostracion", () => {
  panel(demoResources);
  expect(screen.getByRole("link", { name: /inicio de la demostración del panel/ }).getAttribute("href")).toBe("/preview/panel");
});
