// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithQueryClient as render } from "./query-test-utils";
import { CompanyPanel } from "@/components/panel/company-panel";
import { demoResources, type PanelEvent, type PanelResources } from "@/components/panel/panel-data";

vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
HTMLDialogElement.prototype.close = vi.fn();

const identity = { company: "Empresa real", location: "Mérida, Yucatán", name: "Cuenta real", email: "real@example.com", role: "Administrador de empresa", roleCode: "ADMIN_EMPRESA" as const };
const evento = (n: number, action: PanelEvent["action"] = "Acceso"): PanelEvent => ({
  id: `e${n}`, actor: "Regina", action, entity: `Entidad ${n}`, timestamp: `2026-12-${String(10 + n).padStart(2, "0")}T10:00:00.000Z`,
});
const json = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } });
const recursos: PanelResources = { maps: demoResources.maps, areas: demoResources.areas, modules: null, events: [evento(9), evento(8)] };

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))); });

function panel(props: { resources?: PanelResources; eventsCursor?: string | null; loadedAt?: number; preview?: boolean } = {}) {
  return render(<CompanyPanel identity={identity} resources={props.resources ?? recursos} eventsCursor={props.eventsCursor ?? null} loadedAt={props.loadedAt ?? Date.now()} preview={props.preview}
    sessionAction={<button type="button">Cerrar sesión</button>} companyLogo={<span>ER</span>} />);
}
// el cambio de sección enfoca el encabezado en el siguiente frame; se espera para no competir con él
async function irABitacora() {
  fireEvent.click(screen.getAllByRole("button", { name: /^Bitácora/ })[0]);
  await new Promise((r) => requestAnimationFrame(r));
}

describe("estados de los recursos del panel", () => {
  it("con datos recientes del servidor pinta sin indicador de carga ni peticiones", () => {
    panel();
    expect(screen.getByTestId("panel-section").getAttribute("aria-busy")).toBeNull();
    expect(screen.queryByText(/Cargando/)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("marca la sección ocupada mientras refresca datos viejos", async () => {
    let responder!: (r: Response) => void;
    fetchMock.mockImplementation((url) => String(url).startsWith("/api/panel/recursos") ? new Promise((r) => { responder = r; }) : Promise.resolve(json({ items: [], nextCursor: null })));
    panel({ loadedAt: Date.now() - 60_000 });
    await waitFor(() => expect(screen.getByTestId("panel-section").getAttribute("aria-busy")).toBe("true"));
    responder(json({ maps: [], areas: [] }));
    await waitFor(() => expect(screen.getByTestId("panel-section").getAttribute("aria-busy")).toBeNull());
    expect(screen.getAllByText("00").length).toBeGreaterThanOrEqual(2);
  });

  it("muestra un aviso con Reintentar si falla y lo quita al recuperarse", async () => {
    fetchMock.mockImplementation((url) => String(url).startsWith("/api/panel/recursos") ? Promise.resolve(json({ error: "Error interno del servidor" }, 500)) : Promise.resolve(json({ items: [], nextCursor: null })));
    panel({ loadedAt: Date.now() - 60_000 });
    const alerta = await screen.findByRole("alert");
    expect(alerta.textContent).toContain("No se pudieron actualizar los mapas y áreas");
    expect(alerta.textContent).toContain("Se muestra la última información disponible");
    // los datos del servidor siguen visibles
    expect(screen.getByRole("button", { name: `Explorar mapas guardados: ${demoResources.maps.length}` })).toBeTruthy();
    fetchMock.mockImplementation(() => Promise.resolve(json({ maps: demoResources.maps, areas: demoResources.areas })));
    fireEvent.click(within(alerta).getByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("si la sesión expiró pide iniciar sesión en vez de reintentar", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json({ error: "No autenticado" }, 401)));
    panel({ loadedAt: Date.now() - 60_000 });
    const alerta = await screen.findByRole("alert");
    expect(alerta.textContent).toContain("Tu sesión expiró");
    expect(within(alerta).getByRole("link", { name: "Iniciar sesión" }).getAttribute("href")).toBe("/iniciar-sesion");
    expect(within(alerta).queryByRole("button", { name: "Reintentar" })).toBeNull();
  });
});

describe("bitácora paginada", () => {
  it("carga la siguiente página, la anuncia y conserva el foco al llegar al final", async () => {
    fetchMock.mockResolvedValue(json({ items: [evento(7), evento(6)], nextCursor: null }));
    panel({ eventsCursor: "c1" });
    await irABitacora();
    const boton = screen.getByRole("button", { name: "Cargar más eventos" });
    boton.focus();
    fireEvent.click(boton);
    await screen.findByText("Entidad 6");
    expect(fetchMock).toHaveBeenCalledWith("/api/panel/bitacora?cursor=c1", expect.anything());
    expect(screen.getByText("Se cargaron 2 eventos más.").getAttribute("role")).toBe("status");
    expect(screen.queryByRole("button", { name: "Cargar más eventos" })).toBeNull();
    const fin = screen.getByText("Llegaste al inicio del historial.");
    await waitFor(() => expect(document.activeElement).toBe(fin));
    // la región no se vació ni se reordenó: lo nuevo va al final
    const entidades = within(screen.getByRole("region", { name: "Historial de actividad" })).getAllByText(/^Entidad \d$/).map((el) => el.textContent);
    expect(entidades).toEqual(["Entidad 9", "Entidad 8", "Entidad 7", "Entidad 6"]);
  });

  it("el botón mantiene el foco y queda ocupado mientras carga", async () => {
    let responder!: (r: Response) => void;
    fetchMock.mockImplementation(() => new Promise((r) => { responder = r; }));
    panel({ eventsCursor: "c1" });
    await irABitacora();
    const boton = screen.getByRole("button", { name: "Cargar más eventos" });
    boton.focus();
    fireEvent.click(boton);
    await waitFor(() => expect(boton.getAttribute("aria-busy")).toBe("true"));
    expect(boton.hasAttribute("disabled")).toBe(false);
    expect(document.activeElement).toBe(boton);
    fireEvent.click(boton);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    responder(json({ items: [evento(7)], nextCursor: "c2" }));
    await screen.findByText("Se cargó 1 evento más.");
    expect(document.activeElement).toBe(boton);
  });

  it("cambiar la acción pide al servidor y la búsqueda por texto no", async () => {
    fetchMock.mockResolvedValue(json({ items: [evento(5, "Eliminación")], nextCursor: null }));
    panel({ eventsCursor: "c1" });
    await irABitacora();
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar entidad" }), { target: { value: "9" } });
    expect(screen.queryByText("Entidad 8")).toBeNull();
    expect(screen.getByText("Entidad 9")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar entidad" }), { target: { value: "" } });
    fireEvent.click(screen.getByRole("combobox", { name: "Acción" }));
    fireEvent.click(screen.getByRole("option", { name: "Eliminación" }));
    await screen.findByText("Entidad 5");
    expect(fetchMock).toHaveBeenCalledWith("/api/panel/bitacora?accion=Eliminaci%C3%B3n", expect.anything());
    expect(screen.queryByText("Entidad 9")).toBeNull();
    expect(screen.getByText("Llegaste al inicio del historial para esta acción.")).toBeTruthy();
  });

  it("si falla cargar más, avisa y Reintentar vuelve a pedir esa página", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: "Error interno del servidor" }, 500));
    panel({ eventsCursor: "c1" });
    await irABitacora();
    fireEvent.click(screen.getByRole("button", { name: "Cargar más eventos" }));
    const alerta = await screen.findByRole("alert");
    expect(alerta.textContent).toContain("No se pudieron cargar más eventos");
    expect(screen.getByText("Entidad 9")).toBeTruthy();
    fetchMock.mockResolvedValueOnce(json({ items: [evento(7)], nextCursor: null }));
    fireEvent.click(within(alerta).getByRole("button", { name: "Reintentar" }));
    await screen.findByText("Entidad 7");
    expect(fetchMock).toHaveBeenLastCalledWith("/api/panel/bitacora?cursor=c1", expect.anything());
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("muestra el estado vacío cuando la empresa no tiene actividad", async () => {
    panel({ resources: { ...recursos, events: [] } });
    await irABitacora();
    expect(screen.getByText("No hay actividad para esta consulta.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Cargar más eventos" })).toBeNull();
    expect(screen.queryByText(/Llegaste al inicio/)).toBeNull();
  });
});

describe("modo demostración", () => {
  it("navega, filtra y busca sin hacer ninguna petición", async () => {
    panel({ preview: true, resources: demoResources, loadedAt: 0 });
    await irABitacora();
    expect(screen.queryByRole("button", { name: "Cargar más eventos" })).toBeNull();
    fireEvent.click(screen.getByRole("combobox", { name: "Acción" }));
    fireEvent.click(screen.getByRole("option", { name: "Creación" }));
    await waitFor(() => expect(within(screen.getByRole("region", { name: "Historial de actividad" })).queryAllByText(/· Editor de ejemplo/)).toHaveLength(0));
    fireEvent.click(screen.getAllByRole("button", { name: /^Resumen/ })[0]);
    fireEvent.click(screen.getAllByRole("button", { name: /^Mapas y áreas/ })[0]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
