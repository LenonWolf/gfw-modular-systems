import type { ReactElement } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({ account: vi.fn(), maps: vi.fn(), events: vi.fn(), redirect: vi.fn(), notFound: vi.fn() }));

vi.mock("@/lib/server/session", () => ({ authorizedAccount: mocks.account }));
vi.mock("@/lib/server/panel-mapas", () => ({ mapasDelPanel: mocks.maps }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect, notFound: mocks.notFound }));
vi.mock("@/lib/server/panel-bitacora", () => ({ eventosDelPanel: mocks.events }));

import PanelPage from "@/app/panel/page";
import PanelPreviewPage from "@/app/preview/panel/page";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.maps.mockResolvedValue({ maps: [], areas: [] });
  mocks.redirect.mockImplementation(() => { throw new Error("redirect"); });
  mocks.notFound.mockImplementation(() => { throw new Error("404"); });
  mocks.events.mockResolvedValue([]);
});
it("projects an authorized account without exposing database IDs or logo storage paths", async () => {
  mocks.account.mockResolvedValue({ idAdmin: "private-id", nombreAdmin: "Cuenta real", correoAdmin: "real@example.com", rolAdmin: "ADMIN_EMPRESA", empresa: { idEmp: "private-company", razonSocial: "Empresa real", estadoEmp: "31", municipioEmp: "31050", logo: "private-storage-key" } });
  const page = await PanelPage() as ReactElement<{ identity: object }>;
  expect(page.props.identity).toMatchObject({ name: "Cuenta real", company: "Empresa real", role: "Administrador de empresa" });
  expect(JSON.stringify(page.props.identity)).not.toMatch(/private-id|private-company|private-storage-key/);
});

it("carga los mapas y la bitácora real de la empresa sin módulos de ejemplo", async () => {
  mocks.account.mockResolvedValue({ idAdmin: "private-id", nombreAdmin: "Cuenta real", correoAdmin: "real@example.com", rolAdmin: "ADMIN_EMPRESA", empresa: { idEmp: "private-company", razonSocial: "Empresa real", estadoEmp: "31", municipioEmp: "31050", logo: null } });
  mocks.maps.mockResolvedValue({ maps: [{ id: "mapa-real", name: "Planta real", description: "Mapa guardado · 900 × 600 px", width: 900, height: 600, shapes: [] }], areas: [] });
  mocks.events.mockResolvedValue([{ id: "evento-real", actor: "Cuenta real", action: "Creación", entity: "Mapa: Planta real", timestamp: "2026-11-16T00:00:00.000Z" }]);
  const page = await PanelPage() as ReactElement<{ resources: { maps: unknown[]; modules: unknown; events: unknown[] } }>;
  expect(page.props.resources.maps).toHaveLength(1);
  expect(page.props.resources.events).toHaveLength(1);
  expect(page.props.resources.modules).toBeNull();
  expect(JSON.stringify(page.props.resources)).not.toMatch(/demo-|de ejemplo/i);

  expect(mocks.maps).toHaveBeenCalledWith("private-company");
  expect(mocks.events).toHaveBeenCalledWith("private-company", 50);
});

it("preserves anonymous redirects, inactive denial and unexpected failures", async () => {
  mocks.account.mockResolvedValue(null); await expect(PanelPage()).rejects.toThrow("redirect"); expect(mocks.redirect).toHaveBeenCalledWith("/iniciar-sesion");
  mocks.account.mockRejectedValue(new AppError(403, "Acceso no disponible"));
  const denied = await PanelPage(); expect(JSON.stringify(denied)).toContain("Acceso no disponible");
  mocks.account.mockRejectedValue(new Error("service failure")); await expect(PanelPage()).rejects.toThrow("service failure");
});
it("does not authorize preview outside development and never consults account services", () => {
  vi.stubEnv("NODE_ENV", "production"); expect(() => PanelPreviewPage()).toThrow("404");
  vi.stubEnv("NODE_ENV", "development"); expect(PanelPreviewPage().props.preview).toBe(true);
  expect(mocks.account).not.toHaveBeenCalled(); vi.unstubAllEnvs();
});
it("deja que el error boundary muestre la pantalla de error ante fallos temporales", async () => {
  mocks.account.mockRejectedValue(new AppError(503, "Servicio no disponible"));
  await expect(PanelPage()).rejects.toMatchObject({ status: 503 });
  mocks.account.mockResolvedValue({ idAdmin: "a", nombreAdmin: "Cuenta", correoAdmin: "c@example.com", rolAdmin: "ADMIN_EMPRESA", empresa: { idEmp: "e", razonSocial: "Empresa", estadoEmp: "31", municipioEmp: "31050", logo: null } });
  mocks.maps.mockRejectedValue(new Error("database down"));
  await expect(PanelPage()).rejects.toThrow("database down");
});
