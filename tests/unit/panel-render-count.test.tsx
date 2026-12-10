// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { renderWithQueryClient as render } from "./query-test-utils";
import type { PanelEvent } from "@/components/panel/panel-data";

// eventDate se llama una vez por cada EventItem dibujado: sirve de contador de renders
const conteo = vi.hoisted(() => ({ eventDate: vi.fn() }));
vi.mock("@/components/panel/panel-data", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/components/panel/panel-data")>();
  conteo.eventDate.mockImplementation(original.eventDate);
  return { ...original, eventDate: conteo.eventDate };
});

import { CompanyPanel } from "@/components/panel/company-panel";

vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
HTMLDialogElement.prototype.close = vi.fn();
beforeEach(() => { vi.stubGlobal("fetch", vi.fn()); });
afterEach(cleanup);

const identity = { company: "Empresa", location: "Mérida", name: "Cuenta", email: "c@example.com", role: "Administrador de empresa", roleCode: "ADMIN_EMPRESA" as const };
const eventos: PanelEvent[] = Array.from({ length: 300 }, (_, i) => ({
  id: `e${i + 1}`, actor: "Regina", action: "Acceso", entity: `Entidad ${String(i + 1).padStart(3, "0")}`,
  timestamp: new Date(Date.UTC(2026, 11, 1) - i * 60_000).toISOString(),
}));

it("escribir en Buscar entidad con 300 eventos solo dibuja los que entran o salen del resultado", async () => {
  render(<CompanyPanel identity={identity} resources={{ maps: [], areas: [], modules: null, events: eventos }} loadedAt={Date.now()}
    sessionAction={<span>Salir</span>} companyLogo={<span>E</span>} />);
  fireEvent.click(screen.getAllByRole("button", { name: /^Bitácora/ })[0]);
  expect(screen.getAllByRole("listitem").length).toBeGreaterThanOrEqual(300);
  const buscar = screen.getByRole("searchbox", { name: "Buscar entidad" });

  // cada tecla que reduce el resultado: los eventos que siguen visibles no se vuelven a dibujar
  conteo.eventDate.mockClear();
  for (const texto of ["E", "En", "Entidad 0", "Entidad 00"]) fireEvent.change(buscar, { target: { value: texto } });
  expect(screen.getByText("Entidad 009")).toBeTruthy();
  expect(screen.queryByText("Entidad 010")).toBeNull();
  expect(conteo.eventDate).toHaveBeenCalledTimes(0);

  // al borrar, solo se dibujan los 291 que vuelven a entrar
  fireEvent.change(buscar, { target: { value: "" } });
  expect(conteo.eventDate).toHaveBeenCalledTimes(291);
  // 300 elementos en jsdom tardan más que el límite por defecto cuando corre toda la suite
}, 20_000);
