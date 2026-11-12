// @vitest-environment jsdom
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import MapControls from "@/app/mapa/MapControls";
const mock = vi.hoisted(() => ({ api: vi.fn(), save: vi.fn(), hydrate: vi.fn(), cache: vi.fn(), cached: vi.fn() }));
vi.mock("@/app/mapa/cloud", () => ({ api: mock.api, saveWorkspace: mock.save, hydrate: mock.hydrate, cacheWorkspace: mock.cache, cachedWorkspace: mock.cached }));
const workspace = { owner: "empresa", nombre: "Mi mapa", shapes: [] };
beforeEach(() => {
  vi.resetAllMocks();
  mock.cached.mockReturnValue(null);
  mock.api.mockImplementation((url: string) => Promise.resolve(url === "/api/auth/session" ? { user: { idEmp: "empresa" } } : []));
});
afterEach(cleanup);
it("inicia con sesión y guarda el mapa completo desde el botón", async () => {
  const replace = vi.fn();
  mock.save.mockResolvedValue({ ...workspace, id: "mapa", version: 1 });
  render(<MapControls shapes={[]} replace={replace} lock={vi.fn()} background={vi.fn()} />);
  await screen.findByText(/Listo\. Pulsa/);
  fireEvent.click(screen.getByRole("button", { name: "Guardar mapa" }));
  await screen.findByText("Mapa guardado correctamente.");
  expect(mock.save).toHaveBeenCalledWith(expect.objectContaining({ owner: "empresa", nombre: "Mi mapa", shapes: [] }));
  expect(replace).toHaveBeenCalled();
});
it("conserva el borrador y muestra un conflicto del servidor", async () => {
  mock.save.mockRejectedValue(new Error("El mapa cambió; vuelve a cargarlo antes de guardar"));
  render(<MapControls shapes={[]} replace={vi.fn()} lock={vi.fn()} background={vi.fn()} />);
  await screen.findByText(/Listo\. Pulsa/);
  fireEvent.click(screen.getByRole("button", { name: "Guardar mapa" }));
  await screen.findByText(/El mapa cambió/);
  expect((screen.getByLabelText("Nombre del mapa") as HTMLInputElement).value).toBe("Mi mapa");
});
it("no restaura el borrador de otra empresa", async () => {
  mock.cached.mockReturnValue({ ...workspace, owner: "otra-empresa", nombre: "Privado" });
  const replace = vi.fn();
  render(<MapControls shapes={[]} replace={replace} lock={vi.fn()} background={vi.fn()} />);
  await screen.findByText(/Listo\. Pulsa/);
  await waitFor(() => expect(replace).toHaveBeenCalledWith([]));
  expect((screen.getByLabelText("Nombre del mapa") as HTMLInputElement).value).toBe("Mi mapa");
});
