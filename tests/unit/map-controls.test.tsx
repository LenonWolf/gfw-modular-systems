// @vitest-environment jsdom
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithQueryClient as render } from "./query-test-utils";
import MapControls from "@/components/map/map-controls";
import { ApiError } from "@/lib/mapas/cloud";
import { DEFAULT_MAP_SIZE } from "@/lib/mapas/size";
import type { Shape } from "@/lib/mapas/types";
const mock = vi.hoisted(() => ({ api: vi.fn(), save: vi.fn(), hydrate: vi.fn(), cache: vi.fn(), cached: vi.fn(), remove: vi.fn() }));
// las peticiones pasan por lib/client; el borrador y el guardado siguen en lib/mapas/cloud
vi.mock("@/lib/client/http", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/client/http")>()),
  api: mock.api,
}));
vi.mock("@/lib/client/mapas", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/client/mapas")>()),
  hydrate: mock.hydrate,
  deleteMap: mock.remove,
}));
vi.mock("@/lib/mapas/cloud", async () => ({
  api: mock.api,
  saveWorkspace: mock.save,
  hydrate: mock.hydrate,
  deleteMap: mock.remove,
  cacheWorkspace: mock.cache,
  cachedWorkspace: mock.cached,
  // la clase real, para que instanceof funcione igual que en la app
  ApiError: (await import("@/lib/client/http")).ApiError,
}));
const workspace = { owner: "empresa", nombre: "Mi mapa", ancho: 900, alto: 600, shapes: [] };
const renderControls = (shapes: Shape[] = []) => {
  const onSize = vi.fn();
  render(<MapControls owner="empresa" shapes={shapes} replace={vi.fn()} lock={vi.fn()} background={vi.fn()} size={DEFAULT_MAP_SIZE} onSize={onSize} />);
  return { onSize };
};
beforeEach(() => {
  vi.resetAllMocks();
  mock.cached.mockReturnValue(null);
  mock.api.mockResolvedValue([]);
});
afterEach(cleanup);
it("usa el propietario validado en servidor y guarda el mapa completo", async () => {
  const replace = vi.fn();
  mock.save.mockResolvedValue({ ...workspace, id: "mapa", version: 1 });
  render(<MapControls owner="empresa" shapes={[]} replace={replace} lock={vi.fn()} background={vi.fn()} size={DEFAULT_MAP_SIZE} onSize={vi.fn()} />);
  await screen.findByText(/Listo\. Pulsa/);
  expect(mock.api).toHaveBeenCalledTimes(1);
  expect(mock.api).toHaveBeenCalledWith("/api/mapas?pagina=1");
  fireEvent.click(screen.getByRole("button", { name: "Guardar mapa" }));
  await screen.findByText("Mapa guardado correctamente.");
  expect(mock.save).toHaveBeenCalledWith(expect.objectContaining({ owner: "empresa", nombre: "Mi mapa", ancho: 900, alto: 600, shapes: [] }));
  expect(replace).toHaveBeenCalled();
  await waitFor(() =>
    expect(mock.api).toHaveBeenNthCalledWith(2, "/api/mapas?pagina=1"),
  );
});
it("permite editar y guardar aunque falle la lista de mapas", async () => {
  let listCalls = 0;
  mock.api.mockImplementation(() => {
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

it("carga la siguiente página de mapas y anuncia el total actualizado", async () => {
  const firstPage = Array.from({ length: 50 }, (_, index) => ({
    idMapa: `mapa-${index + 1}`,
    nombre: `Mapa ${index + 1}`,
  }));
  let resolveNextPage:
    | ((maps: { idMapa: string; nombre: string }[]) => void)
    | undefined;
  mock.api.mockImplementation((url: string) => {
    if (url === "/api/mapas?pagina=1") return Promise.resolve(firstPage);
    return new Promise((resolve) => {
      resolveNextPage = resolve;
    });
  });
  renderControls();

  await screen.findByRole("option", { name: "Mapa 50" });
  const loadMore = screen.getByRole("button", { name: "Cargar más mapas" });
  fireEvent.click(loadMore);

  await waitFor(() => {
    expect(loadMore.getAttribute("aria-busy")).toBe("true");
    expect((loadMore as HTMLButtonElement).disabled).toBe(true);
  });
  expect(screen.getByText("Cargando más mapas…")).toBeTruthy();

  resolveNextPage?.([{ idMapa: "mapa-51", nombre: "Mapa 51" }]);
  await screen.findByRole("option", { name: "Mapa 51" });
  expect(screen.getByText("Se cargaron 51 mapas guardados.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Cargar más mapas" })).toBeNull();
  expect(mock.api).toHaveBeenNthCalledWith(2, "/api/mapas?pagina=2");
});

it("ofrece iniciar sesión si la lista de mapas rechaza la sesión", async () => {
  mock.api.mockRejectedValue(new ApiError(401, "No autenticado"));
  renderControls();

  await screen.findByText(/Tu sesión expiró/);
  expect(screen.getByRole("link", { name: "Iniciar sesión" }).getAttribute("href")).toBe("/iniciar-sesion");
});

it("ofrece iniciar sesión si guardar responde 401 sin borrar el borrador", async () => {
  mock.save.mockRejectedValue(new ApiError(401, "No autenticado"));
  renderControls();
  await screen.findByText(/Listo\. Pulsa/);

  fireEvent.click(screen.getByRole("button", { name: "Guardar mapa" }));

  await screen.findByText(/Tu sesión expiró/);
  expect(screen.getByRole("link", { name: "Iniciar sesión" }).getAttribute("href")).toBe("/iniciar-sesion");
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
  render(<MapControls owner="empresa" shapes={[]} replace={replace} lock={vi.fn()} background={vi.fn()} size={DEFAULT_MAP_SIZE} onSize={vi.fn()} />);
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
  expect((await screen.findByRole("alert")).textContent).toMatch(/hay figuras fuera/);
  expect(onSize).not.toHaveBeenCalled();
});

it("valida el tamaño personalizado con Zod y asocia el error a cada campo", async () => {
  const { onSize } = renderControls();
  await screen.findByText(/Listo\. Pulsa/);
  onSize.mockClear();
  fireEvent.change(screen.getByLabelText("Tamaño del mapa"), { target: { value: "custom" } });
  fireEvent.change(screen.getByLabelText("Ancho del mapa"), { target: { value: "10" } });
  fireEvent.change(screen.getByLabelText("Alto del mapa"), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Aplicar tamaño" }));
  const ancho = screen.getByLabelText("Ancho del mapa");
  await waitFor(() => expect(ancho.getAttribute("aria-invalid")).toBe("true"));
  expect(document.getElementById(ancho.getAttribute("aria-describedby")!)?.textContent).toMatch(/El ancho debe estar entre/);
  expect(screen.getByText("Escribe el alto del mapa.")).toBeTruthy();
  expect(onSize).not.toHaveBeenCalled();

  fireEvent.change(ancho, { target: { value: "1000" } });
  fireEvent.change(screen.getByLabelText("Alto del mapa"), { target: { value: "700" } });
  fireEvent.click(screen.getByRole("button", { name: "Aplicar tamaño" }));
  await waitFor(() => expect(onSize).toHaveBeenLastCalledWith({ width: 1000, height: 700 }));
});

it("no guarda un mapa sin nombre y enfoca el campo con el error", async () => {
  renderControls();
  await screen.findByText(/Listo\. Pulsa/);
  const name = screen.getByLabelText("Nombre del mapa") as HTMLInputElement;
  fireEvent.change(name, { target: { value: "   " } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar mapa" }));
  expect(await screen.findByText("Escribe un nombre para el mapa.")).toBeTruthy();
  expect(name.getAttribute("aria-invalid")).toBe("true");
  expect(document.activeElement).toBe(name);
  expect(mock.save).not.toHaveBeenCalled();
});

it("traduce los errores de la API al guardar y ofrece reintentar", async () => {
  mock.save.mockRejectedValueOnce(new ApiError(503, "Servicio no disponible")).mockResolvedValueOnce({ ...workspace, id: "mapa", version: 1 });
  renderControls();
  await screen.findByText(/Listo\. Pulsa/);
  fireEvent.click(screen.getByRole("button", { name: "Guardar mapa" }));
  const alert = await screen.findByRole("alert", {}, { timeout: 2000 });
  await waitFor(() => expect(alert.textContent).toMatch(/No se pudo guardar el mapa\. El servicio no está disponible/));
  expect(alert.textContent).not.toMatch(/Servicio no disponible$/);
  fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  await screen.findByText("Mapa guardado correctamente.");
  expect(mock.save).toHaveBeenCalledTimes(2);
});

it.each([
  [413, /supera el tamaño permitido de 2 MiB/],
  [415, /Ese formato de imagen no es compatible\. Usa PNG, JPG o WebP\./],
])("traduce el estado %i al subir la imagen de fondo", async (status, text) => {
  mock.api.mockImplementation((url: string) => url === "/api/mapas/imagen"
    ? Promise.reject(new ApiError(status, "Formato no permitido"))
    : Promise.resolve([]));
  renderControls();
  await screen.findByText(/Listo\. Pulsa/);
  const file = new File(["x"], "fondo.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText("Imagen de fondo"), { target: { files: [file] } });
  await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(text));
  expect(screen.getByRole("alert").textContent).not.toMatch(/Formato no permitido/);
});

it("pide confirmación accesible antes de crear un mapa nuevo", async () => {
  const replace = vi.fn();
  render(<MapControls owner="empresa" shapes={[]} replace={replace} lock={vi.fn()} background={vi.fn()} size={DEFAULT_MAP_SIZE} onSize={vi.fn()} />);
  await screen.findByText(/Listo\. Pulsa/);
  replace.mockClear();
  fireEvent.click(screen.getByRole("button", { name: "Nuevo mapa" }));
  expect(screen.getByRole("dialog", { name: "¿Crear un mapa nuevo?" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(replace).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Nuevo mapa" }));
  fireEvent.click(screen.getByRole("button", { name: "Crear mapa nuevo" }));
  expect(replace).toHaveBeenCalledWith([]);
  expect(screen.getByText("Mapa nuevo, todavía sin guardar.")).toBeTruthy();
});

it("solo permite eliminar cuando hay un mapa guardado seleccionado", async () => {
  renderControls();
  await screen.findByText(/Listo\. Pulsa/);
  expect((screen.getByRole("button", { name: "Eliminar" }) as HTMLButtonElement).disabled).toBe(true);
});

it("elimina un mapa guardado tras confirmar y refresca la lista", async () => {
  mock.api.mockResolvedValueOnce([{ idMapa: "mapa-1", nombre: "Planta" }]).mockResolvedValue([]);
  mock.remove.mockResolvedValue(undefined);
  renderControls();
  await screen.findByText(/Listo\. Pulsa/);
  fireEvent.change(screen.getByLabelText("Mapas guardados"), { target: { value: "mapa-1" } });
  fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
  expect(screen.getByRole("dialog", { name: "¿Eliminar el mapa guardado?" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Eliminar mapa" }));
  await waitFor(() => expect(mock.remove).toHaveBeenCalledWith("mapa-1"));
  await screen.findByText("Mapa eliminado correctamente.");
  expect(mock.api).toHaveBeenCalledWith("/api/mapas?pagina=1");
  expect((screen.getByLabelText("Mapas guardados") as HTMLSelectElement).value).toBe("");
});

it("reinicia el editor si se elimina el mapa abierto", async () => {
  mock.cached.mockReturnValue({ ...workspace, id: "mapa-1", version: 1, nombre: "Planta" });
  mock.api.mockResolvedValueOnce([{ idMapa: "mapa-1", nombre: "Planta" }]).mockResolvedValue([]);
  mock.remove.mockResolvedValue(undefined);
  const replace = vi.fn();
  render(<MapControls owner="empresa" shapes={[]} replace={replace} lock={vi.fn()} background={vi.fn()} size={DEFAULT_MAP_SIZE} onSize={vi.fn()} />);
  await screen.findByText(/Listo\. Pulsa/);
  replace.mockClear();
  fireEvent.change(screen.getByLabelText("Mapas guardados"), { target: { value: "mapa-1" } });
  fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
  fireEvent.click(screen.getByRole("button", { name: "Eliminar mapa" }));
  await screen.findByText(/Se creó un mapa nuevo sin guardar/);
  expect(mock.remove).toHaveBeenCalledWith("mapa-1");
  expect(replace).toHaveBeenCalledWith([]);
  expect((screen.getByLabelText("Nombre del mapa") as HTMLInputElement).value).toBe("Mi mapa");
});

const tresMapas = [{ idMapa: "mapa-1", nombre: "Planta" }, { idMapa: "mapa-2", nombre: "Bodega" }, { idMapa: "mapa-3", nombre: "Oficinas" }];
const opciones = () => Array.from((screen.getByLabelText("Mapas guardados") as HTMLSelectElement).options).map((o) => o.value).filter(Boolean);
async function confirmarEliminar(id: string) {
  fireEvent.change(screen.getByLabelText("Mapas guardados"), { target: { value: id } });
  fireEvent.click(screen.getByRole("button", { name: "Eliminar" }));
  fireEvent.click(screen.getByRole("button", { name: "Eliminar mapa" }));
}

it("quita el mapa de la lista antes de que responda el servidor y lo devuelve a su lugar si falla", async () => {
  mock.api.mockResolvedValue(tresMapas);
  let fallar!: (e: Error) => void;
  mock.remove.mockImplementation(() => new Promise((_, reject) => { fallar = reject; }));
  const lock = vi.fn();
  render(<MapControls owner="empresa" shapes={[]} replace={vi.fn()} lock={lock} background={vi.fn()} size={DEFAULT_MAP_SIZE} onSize={vi.fn()} />);
  await screen.findByRole("option", { name: "Bodega" });
  await confirmarEliminar("mapa-2");

  await waitFor(() => expect(opciones()).toEqual(["mapa-1", "mapa-3"]));
  expect(mock.remove).toHaveBeenCalledWith("mapa-2");
  expect(screen.getByText("Eliminando el mapa…")).toBeTruthy();
  expect(lock).toHaveBeenLastCalledWith(true);

  fallar(new ApiError(503, "Servicio no disponible"));
  await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/No se pudo eliminar el mapa/));
  expect(opciones()).toEqual(["mapa-1", "mapa-2", "mapa-3"]);
  expect(lock).toHaveBeenLastCalledWith(false);
});

it("al eliminar invalida la lista de mapas y los recursos del panel", async () => {
  mock.api.mockResolvedValue(tresMapas);
  mock.remove.mockResolvedValue(undefined);
  const { queryClient } = render(<MapControls owner="empresa" shapes={[]} replace={vi.fn()} lock={vi.fn()} background={vi.fn()} size={DEFAULT_MAP_SIZE} onSize={vi.fn()} />);
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  await screen.findByRole("option", { name: "Bodega" });
  await confirmarEliminar("mapa-2");
  await screen.findByText("Mapa eliminado correctamente.");
  expect(screen.getByText("Mapa eliminado correctamente.").closest("[role]")?.getAttribute("role")).toBe("status");
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["mapas"] });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["panel", "recursos"] });
});

it("deshabilita los controles en conflicto durante cada operación y los habilita al fallar", async () => {
  mock.api.mockResolvedValue(tresMapas);
  let fallar!: (e: Error) => void;
  mock.save.mockImplementation(() => new Promise((_, reject) => { fallar = reject; }));
  renderControls();
  await screen.findByRole("option", { name: "Bodega" });
  fireEvent.change(screen.getByLabelText("Mapas guardados"), { target: { value: "mapa-1" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar mapa" }));

  const conflictivos = () => ["Nuevo mapa", "Cargar", "Eliminar"].map((name) => screen.getByRole("button", { name }) as HTMLButtonElement);
  await waitFor(() => expect(conflictivos().every((b) => b.disabled)).toBe(true));
  expect((screen.getByLabelText("Nombre del mapa") as HTMLInputElement).disabled).toBe(true);
  expect((screen.getByLabelText("Tamaño del mapa") as HTMLSelectElement).disabled).toBe(true);

  fallar(new ApiError(503, "Servicio no disponible"));
  await screen.findByRole("button", { name: "Reintentar" });
  expect(conflictivos().every((b) => !b.disabled)).toBe(true);
  expect((screen.getByLabelText("Nombre del mapa") as HTMLInputElement).disabled).toBe(false);
});

it("abre siempre la versión guardada más reciente y anuncia el resultado", async () => {
  const cloud = { idMapa: "mapa-1", nombre: "Planta", version: 3, ancho: 900, alto: 600, imagenMapa: null, figuras: [] };
  mock.api.mockImplementation((url: string) => Promise.resolve(url.startsWith("/api/mapas?") ? tresMapas : cloud));
  mock.hydrate.mockReturnValue({ ...workspace, id: "mapa-1", version: 3, nombre: "Planta" });
  renderControls();
  await screen.findByRole("option", { name: "Planta" });
  for (let vez = 1; vez <= 2; vez++) {
    fireEvent.change(screen.getByLabelText("Mapas guardados"), { target: { value: "mapa-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Cargar" }));
    fireEvent.click(screen.getByRole("button", { name: "Abrir mapa" }));
    await waitFor(() => expect(mock.api.mock.calls.filter(([url]) => url === "/api/mapas/mapa-1")).toHaveLength(vez));
    await screen.findByText("Mapa cargado correctamente.");
  }
  expect(mock.hydrate).toHaveBeenCalledWith(cloud, "empresa");
  expect((screen.getByLabelText("Nombre del mapa") as HTMLInputElement).value).toBe("Planta");
});

it("si abrir falla lo anuncia como alerta y Reintentar repite la misma apertura", async () => {
  let detalle = 0;
  mock.api.mockImplementation((url: string) => {
    if (url.startsWith("/api/mapas?")) return Promise.resolve(tresMapas);
    detalle += 1;
    return detalle === 1 ? Promise.reject(new ApiError(503, "Servicio no disponible")) : Promise.resolve({ idMapa: "mapa-3", nombre: "Oficinas", version: 1, ancho: 900, alto: 600, imagenMapa: null, figuras: [] });
  });
  mock.hydrate.mockReturnValue({ ...workspace, id: "mapa-3", version: 1, nombre: "Oficinas" });
  renderControls();
  await screen.findByRole("option", { name: "Oficinas" });
  fireEvent.change(screen.getByLabelText("Mapas guardados"), { target: { value: "mapa-3" } });
  fireEvent.click(screen.getByRole("button", { name: "Cargar" }));
  fireEvent.click(screen.getByRole("button", { name: "Abrir mapa" }));
  await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/No se pudo (abrir|cargar) el mapa/));
  fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  await screen.findByText("Mapa cargado correctamente.");
  expect(mock.api).toHaveBeenLastCalledWith("/api/mapas/mapa-3", expect.objectContaining({ signal: expect.any(AbortSignal) }));
});

it("si eliminar falla, Reintentar vuelve a eliminar el mismo mapa", async () => {
  mock.api.mockResolvedValue(tresMapas);
  mock.remove.mockRejectedValueOnce(new ApiError(503, "Servicio no disponible")).mockResolvedValueOnce(undefined);
  renderControls();
  await screen.findByRole("option", { name: "Oficinas" });
  await confirmarEliminar("mapa-3");
  await screen.findByRole("button", { name: "Reintentar" });
  fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  await screen.findByText("Mapa eliminado correctamente.");
  expect(mock.remove).toHaveBeenNthCalledWith(2, "mapa-3");
});
