// @vitest-environment jsdom
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import MapControls from "@/app/mapa/MapControls";
import { ApiError } from "@/app/mapa/cloud";
import { DEFAULT_MAP_SIZE } from "@/lib/mapas/size";
import type { Shape } from "@/app/mapa/types";
const mock = vi.hoisted(() => ({ api: vi.fn(), save: vi.fn(), hydrate: vi.fn(), cache: vi.fn(), cached: vi.fn() }));
vi.mock("@/app/mapa/cloud", () => ({
  api: mock.api,
  saveWorkspace: mock.save,
  hydrate: mock.hydrate,
  cacheWorkspace: mock.cache,
  cachedWorkspace: mock.cached,
  ApiError: class ApiError extends Error {
    constructor(public status: number, message: string) {
      super(message);
      this.name = "ApiError";
    }
  },
}));
const workspace = { owner: "empresa", nombre: "Mi mapa", ancho: 900, alto: 600, shapes: [] };
const renderControls = (shapes: Shape[] = []) => {
  const onSize = vi.fn();
  render(<MapControls shapes={shapes} replace={vi.fn()} lock={vi.fn()} background={vi.fn()} size={DEFAULT_MAP_SIZE} onSize={onSize} />);
  return { onSize };
};
beforeEach(() => {
  vi.resetAllMocks();
  mock.cached.mockReturnValue(null);
  mock.api.mockImplementation((url: string) => Promise.resolve(url === "/api/auth/session" ? { user: { idEmp: "empresa", idAdmin: "admin" }, invalido: false, authError: false } : []));
});
afterEach(cleanup);
it("inicia con sesión y guarda el mapa completo desde el botón", async () => {
  const replace = vi.fn();
  mock.save.mockResolvedValue({ ...workspace, id: "mapa", version: 1 });
  render(<MapControls shapes={[]} replace={replace} lock={vi.fn()} background={vi.fn()} size={DEFAULT_MAP_SIZE} onSize={vi.fn()} />);
  await screen.findByText(/Listo\. Pulsa/);
  fireEvent.click(screen.getByRole("button", { name: "Guardar mapa" }));
  await screen.findByText("Mapa guardado correctamente.");
  expect(mock.save).toHaveBeenCalledWith(expect.objectContaining({ owner: "empresa", nombre: "Mi mapa", ancho: 900, alto: 600, shapes: [] }));
  expect(replace).toHaveBeenCalled();
});
it("permite editar y guardar aunque falle la lista de mapas", async () => {
  let listCalls = 0;
  mock.api.mockImplementation((url: string) => {
    if (url === "/api/auth/session") return Promise.resolve({ user: { idEmp: "empresa", idAdmin: "admin" }, invalido: false, authError: false });
    listCalls += 1;
    return listCalls === 1 ? Promise.reject(new Error("Lista no disponible")) : Promise.resolve([]);
  });
  mock.save.mockResolvedValue({ ...workspace, id: "mapa", version: 1 });
  renderControls();

  await screen.findByText(/No se pudo cargar la lista/);
  expect((screen.getByLabelText("Nombre del mapa") as HTMLInputElement).disabled).toBe(false);

  fireEvent.click(screen.getByRole("button", { name: "Guardar mapa" }));
  await screen.findByText("Mapa guardado correctamente.");
  expect(mock.save).toHaveBeenCalled();
});

it("permite reintentar cuando falla la sesión inicial", async () => {
  let sessionCalls = 0;
  mock.api.mockImplementation((url: string) => {
    if (url !== "/api/auth/session") return Promise.resolve([]);
    sessionCalls += 1;
    return sessionCalls === 1
      ? Promise.reject(new Error("Sesión no disponible"))
      : Promise.resolve({ user: { idEmp: "empresa", idAdmin: "admin" }, invalido: false, authError: false });
  });
  renderControls();

  await screen.findByText("Sesión no disponible");
  fireEvent.click(screen.getByRole("button", { name: "Reintentar carga" }));

  await screen.findByText(/Listo\. Pulsa/);
  expect((screen.getByLabelText("Nombre del mapa") as HTMLInputElement).disabled).toBe(false);
});

it("no permite editar y ofrece iniciar sesión cuando la sesión expiró", async () => {
  mock.api.mockImplementation((url: string) => {
    if (url === "/api/auth/session") return Promise.resolve({ user: { idEmp: "empresa", idAdmin: "admin" }, invalido: true, authError: false });
    return Promise.resolve([]);
  });
  renderControls();

  await screen.findByText(/Tu sesión expiró/);
  expect(screen.getByRole("link", { name: "Iniciar sesión" }).getAttribute("href")).toBe("/log-in");
  expect((screen.getByLabelText("Nombre del mapa") as HTMLInputElement).disabled).toBe(true);
});

it("ofrece iniciar sesión si guardar responde 401 sin borrar el borrador", async () => {
  mock.save.mockRejectedValue(new ApiError(401, "No autenticado"));
  renderControls();
  await screen.findByText(/Listo\. Pulsa/);

  fireEvent.click(screen.getByRole("button", { name: "Guardar mapa" }));

  await screen.findByText(/Tu sesión expiró/);
  expect(screen.getByRole("link", { name: "Iniciar sesión" }).getAttribute("href")).toBe("/log-in");
  expect((screen.getByLabelText("Nombre del mapa") as HTMLInputElement).value).toBe("Mi mapa");
});

it("conserva el borrador y muestra un conflicto del servidor", async () => {
  mock.save.mockRejectedValue(new Error("El mapa cambió; vuelve a cargarlo antes de guardar"));
  renderControls();
  await screen.findByText(/Listo\. Pulsa/);
  fireEvent.click(screen.getByRole("button", { name: "Guardar mapa" }));
  await screen.findByText(/El mapa cambió/);
  const name = screen.getByLabelText("Nombre del mapa") as HTMLInputElement;
  expect(name.value).toBe("Mi mapa");
  expect(name.disabled).toBe(false);
});
it("no restaura el borrador de otra empresa", async () => {
  mock.cached.mockReturnValue({ ...workspace, owner: "otra-empresa", nombre: "Privado" });
  const replace = vi.fn();
  render(<MapControls shapes={[]} replace={replace} lock={vi.fn()} background={vi.fn()} size={DEFAULT_MAP_SIZE} onSize={vi.fn()} />);
  await screen.findByText(/Listo\. Pulsa/);
  await waitFor(() => expect(replace).toHaveBeenCalledWith([]));
  expect((screen.getByLabelText("Nombre del mapa") as HTMLInputElement).value).toBe("Mi mapa");
});
it("cambia el tamaño con un preset y lo comunica al mapa", async () => {
  const { onSize } = renderControls();
  await screen.findByText(/Listo\. Pulsa/);
  fireEvent.change(screen.getByLabelText("Tamaño del mapa"), { target: { value: "screen-16-9" } });
  expect(onSize).toHaveBeenLastCalledWith({ width: 1280, height: 720 });
  await screen.findByText(/Tamaño del mapa: 1280/);
});
it("bloquea reducir el área si hay figuras fuera", async () => {
  const { onSize } = renderControls([{ id: 1, kind: "square", points: [800, 500, 850, 550] }]);
  await screen.findByText(/Listo\. Pulsa/);
  onSize.mockClear();
  fireEvent.change(screen.getByLabelText("Tamaño del mapa"), { target: { value: "custom" } });
  fireEvent.change(screen.getByLabelText("Ancho del mapa"), { target: { value: "240" } });
  fireEvent.change(screen.getByLabelText("Alto del mapa"), { target: { value: "240" } });
  fireEvent.click(screen.getByRole("button", { name: "Aplicar tamaño" }));
  expect(onSize).not.toHaveBeenCalled();
  expect(screen.getByRole("status").textContent).toMatch(/hay figuras fuera/);
});
