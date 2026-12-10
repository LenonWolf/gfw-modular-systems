// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderWithQueryClient as render } from "./query-test-utils";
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
  expect(screen.getByText("No hay actividad para esta consulta.")).toBeTruthy();
});

const realIdentity = { company: "Empresa real", location: "Mérida, Yucatán", name: "Cuenta real", email: "real@example.com", role: "Administrador de empresa", roleCode: "ADMIN_EMPRESA" as const };
function realPanel(resources: PanelResources) {
  return render(<CompanyPanel identity={realIdentity} resources={resources} sessionAction={<button type="button">Cerrar sesión</button>} companyLogo={<span>ER</span>} />);
}

it("el panel real no muestra textos ni datos de ejemplo", () => {
  realPanel({ maps: [], areas: [], modules: null, events: null });
  const sections = ["Resumen", "Mapas y áreas", "Módulos informativos", "Bitácora", "Empresa y cuenta"];
  for (const name of sections) {
    fireEvent.click(screen.getAllByRole("button", { name: new RegExp(name) })[0]);
    expect(document.body.textContent).not.toMatch(/ejemplo|demostración|prototipo/i);
  }
});

it("el panel real indica que módulos y bitácora aún no están disponibles", () => {
  realPanel({ maps: [], areas: [], modules: null, events: null });
  const unavailableModules = screen.getByRole("button", { name: "Explorar módulos: aún no disponible" });
  expect(unavailableModules.querySelector("svg")).toBeNull();
  expect(screen.getByText(/Todavía no hay mapas guardados\./)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Crear tu primer mapa" }).getAttribute("href")).toBe("/mapa");
  fireEvent.click(screen.getAllByRole("button", { name: /Módulos informativos/ })[0]);
  expect(screen.getByRole("heading", { name: "Módulos informativos aún no disponibles" })).toBeTruthy();
  expect(screen.queryByRole("searchbox")).toBeNull();
  expect(screen.getByRole("link", { name: "Abrir editor de mapas" }).getAttribute("href")).toBe("/mapa");
  fireEvent.click(screen.getAllByRole("button", { name: /Bitácora/ })[0]);
  expect(screen.getByRole("heading", { name: "Bitácora aún no disponible" })).toBeTruthy();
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

it("muestra los mapas guardados en solo lectura, sus áreas reales y las puertas resaltadas", () => {
  const resources: PanelResources = {
    ...demoResources,
    maps: [{ id: "real", name: "Planta real", description: "Mapa guardado · 900 × 600 px", width: 900, height: 600, shapes: [{ id: "shape-1", kind: "square", points: [10, 10, 270, 10, 270, 190, 10, 190], fill: "#A4F4CF", areaId: "area-real", doors: [{ id: "door-1", edge: 0, offset: 60, width: 40, swing: 1 }] }] }],
    areas: [{ id: "area-real", mapId: "real", name: "Recepción real", description: "Área guardada desde el editor.", x: 10, y: 10, width: 260, height: 180 }],
  };
  render(<CompanyPanel identity={previewIdentity} resources={resources} sessionAction={<Link href="/">Cerrar</Link>} companyLogo={<span>OE</span>} />);
  fireEvent.click(screen.getAllByRole("button", { name: /Mapas y áreas/ })[0]);
  const svg = screen.getByRole("group", { name: /Mapa guardado Planta real/ });
  expect(svg).toBeTruthy();
  expect(screen.getByText("Mapa guardado · Solo lectura")).toBeTruthy();
  expect(screen.queryByText("Esquema de ejemplo")).toBeNull();
  expect(screen.getByLabelText("Mapa guardado")).toBeTruthy();
  expect(within(svg).getByText("Recepción real")).toBeTruthy();
  expect(svg.querySelector('[data-compass="rose"]')).toBeTruthy();
  const strokes = Array.from(svg.querySelectorAll("line")).map((line) => line.getAttribute("stroke"));
  expect(strokes).toContain("#113323");
  expect(strokes).toContain("#A4F4CF");
  fireEvent.click(screen.getByRole("button", { name: /01.*Recepción real/ }));
  expect(screen.getByText("Área guardada desde el editor.")).toBeTruthy();
  expect(screen.getByText("Esta área no tiene módulos vinculados.")).toBeTruthy();
});

it("permite cambiar el mapa desde el Dropdown con el teclado", () => {
  const firstMap = demoResources.maps[0];
  const secondMap = { ...firstMap, id: "second-map", name: "Segundo mapa" };
  render(
    <CompanyPanel
      identity={previewIdentity}
      resources={{ ...demoResources, maps: [firstMap, secondMap] }}
      sessionAction={<span>Salir</span>}
      companyLogo={<span>Logo</span>}
      initialMapId={firstMap.id}
    />,
  );

  const mapDropdown = screen.getByRole("combobox", { name: "Mapa guardado" });
  fireEvent.keyDown(mapDropdown, { key: "ArrowDown" });
  fireEvent.keyDown(mapDropdown, { key: "ArrowDown" });
  fireEvent.keyDown(mapDropdown, { key: "Enter" });

  expect(mapDropdown.textContent).toContain("Segundo mapa");
  expect(screen.getByRole("region", { name: "Segundo mapa" })).toBeTruthy();
});

it("lista todas las áreas con descripciones completas y enlaces al área exacta", () => {
  const description = "Descripción extensa del área J. ".repeat(30);
  render(<CompanyPanel identity={previewIdentity} resources={{ ...demoResources,
    maps: [{ id: "mapa-real", name: "Planta", description: "Guardado", shapes: [] }],
    areas: [
      { id: "area-j", mapId: "mapa-real", name: "Área J", description, imageSrc: "/api/mapas/imagen?path=empresa%2Ffoto.webp", x: 0, y: 0, width: 10, height: 10 },
      { id: "area-k", mapId: "mapa-real", name: "Área K", description: "Otra descripción completa", x: 0, y: 0, width: 10, height: 10 },
      { id: "otra", mapId: "otro-mapa", name: "Oculta", description: "No debe aparecer", x: 0, y: 0, width: 10, height: 10 },
    ],
  }} sessionAction={<span>Salir</span>} companyLogo={<span>Logo</span>} initialMapId="mapa-real" initialAreaId="area-j" />);
  const list = screen.getByRole("region", { name: "Áreas del mapa" });
  expect(within(list).getByText(description.trim())).toBeTruthy();
  expect(within(list).getByText("Otra descripción completa").closest("[hidden]")).toBeTruthy();
  expect(within(list).queryByText("No debe aparecer")).toBeNull();
  expect(within(list).getByRole("link", { name: "Editar información de Área J" }).getAttribute("href")).toBe("/mapa/areas/area-j?mapa=mapa-real");
  fireEvent.error(within(list).getByRole("img", { name: "Imagen de Área J" }));
  expect(within(list).getByText("No se pudo cargar la imagen del área.")).toBeTruthy();
});

it("la demostración muestra todas las áreas pero no ofrece edición de datos de ejemplo", () => {
  panel(demoResources);
  fireEvent.click(screen.getAllByRole("button", { name: /Mapas y áreas/ })[0]);
  fireEvent.click(screen.getByRole("button", { name: "Mostrar información de Administración" }));
  expect(screen.getByText("Área de coordinación y gestión interna del recinto.")).toBeTruthy();
  expect(screen.queryByRole("link", { name: /Editar información/ })).toBeNull();
  expect(
    screen.getByRole("group", { name: /Plano esquemático/ }).querySelector('[data-compass="rose"]')
  ).toBeTruthy();
});

it("despliega solo un área y permite ocultar su información", () => {
  panel(demoResources);
  fireEvent.click(screen.getAllByRole("button", { name: /Mapas y áreas/ })[0]);
  const reception = screen.getByRole("button", { name: "Mostrar información de Recepción" });
  expect(reception.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(reception);
  expect(screen.getByRole("button", { name: "Ocultar información de Recepción" }).getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Mostrar información de Administración" }));
  expect(screen.getByRole("button", { name: "Mostrar información de Recepción" }).getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(screen.getByRole("button", { name: "Ocultar información de Administración" }));
  expect(screen.getByRole("button", { name: "Mostrar información de Administración" }).getAttribute("aria-expanded")).toBe("false");
});
