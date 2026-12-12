// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AreaInfoClient } from "@/app/mapa/areas/[id]/area-info-client";
import { renderWithQueryClient } from "./query-test-utils";
import {
  createAreaRecord,
  getArea,
  shapeSnapshot,
  updateAreaDetails,
  upsertArea,
} from "@/lib/mapas/area-storage";

vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => (
    <span role="img" aria-label={alt} />
  ),
}));

const image = "data:image/webp;base64,AAAA";

function makeSavedArea() {
  return {
    idArea: "area-1",
    idMapa: "map-1",
    nombre: "Recepción",
    descripcion: "Descripción inicial",
    imagen: null,
    version: 1,
  };
}

function seed(name = "Recepción") {
  const area = createAreaRecord({
    name,
    shape: shapeSnapshot({
      kind: "square",
      points: [0, 0, 100, 0, 100, 100, 0, 100],
    }),
  });
  upsertArea({
    ...area,
    description: "Punto de bienvenida.",
    imageDataUrl: image,
  });
  return area;
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("renders the area title, image and description", () => {
  const area = seed();
  render(<AreaInfoClient areaId={area.id} />);

  expect(screen.getByRole("heading", { name: "Recepción" })).toBeTruthy();
  expect(screen.getByRole("img", { name: "Imagen de Recepción" })).toBeTruthy();
  expect(
    (screen.getByLabelText("Descripción") as HTMLTextAreaElement).value
  ).toBe("Punto de bienvenida.");
  expect(
    (screen.getByRole("link", { name: /Volver al mapa/ }) as HTMLAnchorElement)
      .getAttribute("href")
  ).toBe("/mapa");
});

it("saves description changes in local storage", async () => {
  const area = seed("Sala");
  render(<AreaInfoClient areaId={area.id} />);

  fireEvent.change(screen.getByLabelText("Descripción"), {
    target: { value: "  Nueva descripción  " },
  });
  fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

  await waitFor(() => {
    expect(screen.getAllByRole("status").map((node) => node.textContent).join(" ")).toContain("guardada");
  });
  expect(getArea(area.id)?.description).toBe("Nueva descripción");
});

it("muestra el error de nombre junto al campo y lo enfoca", async () => {
  const area = seed("Sala");
  render(<AreaInfoClient areaId={area.id} />);
  const input = screen.getByLabelText("Nombre del área") as HTMLInputElement;
  fireEvent.change(input, { target: { value: "   " } });
  fireEvent.submit(input.closest("form")!);
  await waitFor(() => {
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const error = document.getElementById(input.getAttribute("aria-describedby")!);
    expect(error?.textContent).toMatch(/Escribe un nombre para el área/);
    expect(document.activeElement).toBe(input);
  });
  expect(getArea(area.id)?.name).toBe("Sala");
});

it("restablece el formulario cuando cambian los datos iniciales del área", async () => {
  const area = seed("Sala");
  render(<AreaInfoClient areaId={area.id} />);
  const name = screen.getByLabelText("Nombre del área") as HTMLInputElement;
  fireEvent.change(name, { target: { value: "Borrador sin guardar" } });

  const updated = getArea(area.id)!;
  updateAreaDetails(area.id, {
    name: "Nombre actualizado",
    description: updated.description,
    imageDataUrl: updated.imageDataUrl,
  });

  await waitFor(() => {
    expect(name.value).toBe("Nombre actualizado");
  });
});

it("guarda áreas remotas mediante una mutación y restablece los valores confirmados", async () => {
  const savedArea = makeSavedArea();
  const updatedArea = { ...savedArea, descripcion: "Descripción actualizada", version: 2 };
  const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    const data = init?.method === "PATCH" ? updatedArea : savedArea;
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);

  renderWithQueryClient(<AreaInfoClient areaId="area-1" mapId="map-1" />);
  const description = await screen.findByLabelText("Descripción") as HTMLTextAreaElement;
  fireEvent.change(description, { target: { value: "Descripción actualizada" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

  await screen.findByText("Información guardada.");
  await waitFor(() => {
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/mapas/map-1/areas/area-1",
      expect.objectContaining({ method: "PATCH" }),
    );
    expect(description.value).toBe("Descripción actualizada");
  });
});

it("reintenta la consulta de un área remota después de un error", async () => {
  const savedArea = makeSavedArea();
  let requestCount = 0;
  const fetchMock = vi.fn(async () => {
    requestCount += 1;
    if (requestCount === 1) {
      return new Response(JSON.stringify({ error: "Error temporal" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify(savedArea), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);

  renderWithQueryClient(<AreaInfoClient areaId="area-1" mapId="map-1" />);

  await screen.findByText(/No se pudo cargar la información del área/);
  fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));

  expect(await screen.findByLabelText("Nombre del área")).toBeTruthy();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it("conecta los errores de guardado remoto con la alerta del formulario RHF", async () => {
  const savedArea = makeSavedArea();
  const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === "PATCH") {
      return new Response(JSON.stringify({ error: "Conflicto de versión" }), {
        status: 409,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify(savedArea), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);

  renderWithQueryClient(<AreaInfoClient areaId="area-1" mapId="map-1" />);
  const description = await screen.findByLabelText("Descripción");
  fireEvent.change(description, { target: { value: "Descripción nueva" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

  const error = await screen.findByText(/El área cambió desde que la abriste/);
  expect(error.closest('[role="alert"]')).toBeTruthy();
});

it("shows a safe not-found state for unknown areas", () => {
  render(<AreaInfoClient areaId="missing-area" />);

  expect(
    screen.getByRole("heading", { name: "Área no encontrada" })
  ).toBeTruthy();
  expect(
    (screen.getByRole("link", { name: /Volver al mapa/ }) as HTMLAnchorElement)
      .getAttribute("href")
  ).toBe("/mapa");
});

it("Guardar muestra el estado de carga de la biblioteca y no admite un segundo envío", async () => {
  const savedArea = makeSavedArea();
  let responder!: (r: Response) => void;
  const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) =>
    init?.method === "PATCH"
      ? new Promise<Response>((r) => { responder = r; })
      : Promise.resolve(new Response(JSON.stringify(savedArea), { status: 200, headers: { "Content-Type": "application/json" } })));
  vi.stubGlobal("fetch", fetchMock);

  renderWithQueryClient(<AreaInfoClient areaId="area-1" mapId="map-1" />);
  const description = await screen.findByLabelText("Descripción");
  fireEvent.change(description, { target: { value: "Otra descripción" } });
  const guardar = screen.getByRole("button", { name: "Guardar" }) as HTMLButtonElement;
  fireEvent.click(guardar);

  await waitFor(() => expect(guardar.getAttribute("aria-busy")).toBe("true"));
  expect(guardar.disabled).toBe(true);
  fireEvent.click(guardar);
  fireEvent.submit(guardar.closest("form")!);
  expect(fetchMock.mock.calls.filter(([, init]) => init?.method === "PATCH")).toHaveLength(1);

  responder(new Response(JSON.stringify({ ...savedArea, descripcion: "Otra descripción", version: 2 }), { status: 200, headers: { "Content-Type": "application/json" } }));
  await screen.findByText("Información guardada.");
  expect(guardar.getAttribute("aria-busy")).toBe("false");
});
