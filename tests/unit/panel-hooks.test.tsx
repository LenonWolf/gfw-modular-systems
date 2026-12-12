// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createQueryWrapper, createTestQueryClient } from "./query-test-utils";
import { usePanelRecursos } from "@/hooks/use-panel-recursos";
import { useBitacora } from "@/hooks/use-bitacora";
import { demoResources, type PaginaBitacora, type PanelEvent } from "@/components/panel/panel-data";
import type { AccionBitacora } from "@/lib/validation/panel";

const evento = (n: number, action: PanelEvent["action"] = "Acceso"): PanelEvent => ({
  id: `e${n}`, actor: "Regina", action, entity: `Entidad ${n}`, timestamp: `2026-12-0${n}T10:00:00.000Z`,
});
const respuesta = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } });

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => { vi.unstubAllGlobals(); });

describe("usePanelRecursos", () => {
  const recursos = { maps: demoResources.maps, areas: demoResources.areas };

  it("pinta los datos del servidor sin pedir nada y calcula los conteos con select", () => {
    const { result } = renderHook(() => usePanelRecursos({ initialData: recursos, initialDataUpdatedAt: Date.now() }), { wrapper: createQueryWrapper() });
    expect(result.current.isPending).toBe(false);
    expect(result.current.data?.conteo).toEqual({ mapas: recursos.maps.length, areas: recursos.areas.length });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("vuelve a pedir al servidor cuando los datos iniciales ya son viejos", async () => {
    fetchMock.mockResolvedValue(respuesta({ maps: [], areas: [] }));
    const { result } = renderHook(() => usePanelRecursos({ initialData: recursos, initialDataUpdatedAt: Date.now() - 60_000 }), { wrapper: createQueryWrapper() });
    await waitFor(() => expect(result.current.data?.conteo.mapas).toBe(0));
    expect(fetchMock).toHaveBeenCalledWith("/api/panel/recursos", expect.objectContaining({ cache: "no-store" }));
  });

  it("en demostración no usa la red, ni al refrescar", async () => {
    const { result } = renderHook(() => usePanelRecursos({ initialData: recursos, initialDataUpdatedAt: 0, preview: true }), { wrapper: createQueryWrapper() });
    await act(async () => { await result.current.refetch(); });
    expect(result.current.data?.maps).toEqual(recursos.maps);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("useBitacora", () => {
  const primeraPagina: PaginaBitacora = { items: [evento(3), evento(2)], nextCursor: "c1" };

  it("aplana las páginas y pide la siguiente con el cursor", async () => {
    fetchMock.mockResolvedValue(respuesta({ items: [evento(1)], nextCursor: null }));
    const { result } = renderHook(() => useBitacora({ accion: "Todas", primeraPagina, initialDataUpdatedAt: Date.now() }), { wrapper: createQueryWrapper() });
    expect(result.current.data?.map((e) => e.id)).toEqual(["e3", "e2"]);
    expect(result.current.hasNextPage).toBe(true);
    await act(async () => { await result.current.fetchNextPage(); });
    expect(fetchMock).toHaveBeenCalledWith("/api/panel/bitacora?cursor=c1", expect.anything());
    await waitFor(() => expect(result.current.data?.map((e) => e.id)).toEqual(["e3", "e2", "e1"]));
    expect(result.current.hasNextPage).toBe(false);
  });

  it("cambiar la acción pide una consulta nueva filtrada en el servidor", async () => {
    fetchMock.mockResolvedValue(respuesta({ items: [evento(4, "Eliminación")], nextCursor: null }));
    const client = createTestQueryClient();
    const { result, rerender } = renderHook(({ accion }: { accion: AccionBitacora }) => useBitacora({ accion, primeraPagina, initialDataUpdatedAt: Date.now() }), {
      wrapper: createQueryWrapper(client), initialProps: { accion: "Todas" as AccionBitacora },
    });
    expect(fetchMock).not.toHaveBeenCalled();
    rerender({ accion: "Eliminación" });
    await waitFor(() => expect(result.current.data?.map((e) => e.id)).toEqual(["e4"]));
    expect(fetchMock).toHaveBeenCalledWith("/api/panel/bitacora?accion=Eliminaci%C3%B3n", expect.anything());
  });

  it("en demostración filtra los fixtures sin llamar a fetch", async () => {
    const fixtures: PaginaBitacora = { items: demoResources.events, nextCursor: null };
    const { result, rerender } = renderHook(({ accion }: { accion: AccionBitacora }) => useBitacora({ accion, primeraPagina: fixtures, preview: true }), {
      wrapper: createQueryWrapper(), initialProps: { accion: "Todas" as AccionBitacora },
    });
    expect(result.current.data).toHaveLength(demoResources.events.length);
    expect(result.current.hasNextPage).toBe(false);
    rerender({ accion: "Creación" });
    await waitFor(() => expect(result.current.data?.every((e) => e.action === "Creación")).toBe(true));
    expect(result.current.data?.length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
