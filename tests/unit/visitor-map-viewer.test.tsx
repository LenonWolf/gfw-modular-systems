// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { VisitorMapViewer } from "@/components/maps/visitor-map-viewer";
import { MapDrawing } from "@/components/maps/map-drawing";
import { demoVisitorMap } from "@/app/preview/mapa-visitante/demo-map";
import type { VisitorMapData } from "@/lib/contracts/map-viewer";

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("muestra un mapa precargado, sus figuras y puertas sin funciones de edición", () => {
  const { container } = render(<VisitorMapViewer map={demoVisitorMap} />);
  expect(screen.getByRole("heading", { name: "Sede central" })).toBeTruthy();
  expect(container.querySelectorAll("polygon")).toHaveLength(4);
  expect(container.querySelectorAll("polyline")).toHaveLength(1);
  expect(container.querySelector("path[d^='M ']")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /guardar|editar|borrar|crear/i })).toBeNull();
  expect(container.querySelector("a, input, textarea, form")).toBeNull();
});

it("permite consultar y cerrar áreas con ratón y teclado", () => {
  render(<VisitorMapViewer map={demoVisitorMap} />);
  expect(screen.queryByText(demoVisitorMap.areas[0].description)).toBeNull();
  fireEvent.keyDown(screen.getByRole("button", { name: "Seleccionar área Recepción" }), { key: "Enter" });
  expect(screen.getByText(demoVisitorMap.areas[0].description)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /02.*Atención a visitantes/ }));
  expect(screen.queryByText(demoVisitorMap.areas[0].description)).toBeNull();
  expect(screen.getByText(demoVisitorMap.areas[1].description)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /02.*Atención a visitantes/ }));
  expect(screen.queryByText(demoVisitorMap.areas[1].description)).toBeNull();
});

it("el zoom y las teclas del editor no cambian datos ni escriben en almacenamiento", () => {
  const map = structuredClone(demoVisitorMap);
  const before = JSON.stringify(map);
  const storage = vi.spyOn(Storage.prototype, "setItem");
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  const { container } = render(<VisitorMapViewer map={map} />);
  const points = container.querySelector("polygon")!.getAttribute("points");
  for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole("button", { name: "Acercar mapa" }));
  expect(screen.getByLabelText("Nivel de zoom").textContent).toBe("300%");
  expect((screen.getByRole("button", { name: "Acercar mapa" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.keyDown(screen.getByRole("button", { name: "Seleccionar área Recepción" }), { key: "Delete" });
  fireEvent.click(screen.getByRole("button", { name: "Ajustar mapa" }));
  expect(screen.getByLabelText("Nivel de zoom").textContent).toBe("100%");
  expect(container.querySelector("polygon")!.getAttribute("points")).toBe(points);
  expect(JSON.stringify(map)).toBe(before);
  expect(storage).not.toHaveBeenCalled(); expect(fetchSpy).not.toHaveBeenCalled();
});

it("reinicia selección y zoom al cambiar de mapa", () => {
  const { rerender } = render(<VisitorMapViewer map={demoVisitorMap} />);
  fireEvent.click(screen.getByRole("button", { name: /01.*Recepción/ }));
  fireEvent.click(screen.getByRole("button", { name: "Acercar mapa" }));
  rerender(<VisitorMapViewer map={{ ...demoVisitorMap, id: "otro-mapa", name: "Otro mapa" }} />);
  expect(screen.getByLabelText("Nivel de zoom").textContent).toBe("100%");
  expect(screen.queryByText(demoVisitorMap.areas[0].description)).toBeNull();
});

it("admite mapas vacíos y avisa si no hay datos o la imagen falla", () => {
  const { rerender } = render(<VisitorMapViewer map={null} />);
  expect(screen.getByText("No hay un mapa disponible para consultar.")).toBeTruthy();
  rerender(<VisitorMapViewer map={{ ...demoVisitorMap, shapes: [], areas: [] }} />);
  expect(screen.getByText("Mapa sin figuras")).toBeTruthy();
  expect(screen.getByText("Este mapa no tiene información de áreas.")).toBeTruthy();
  rerender(<VisitorMapViewer map={demoVisitorMap} />);
  fireEvent.click(screen.getByRole("button", { name: /01.*Recepción/ }));
  fireEvent.error(screen.getByRole("img", { name: "Imagen de Recepción" }));
  expect(screen.getByText("No se pudo cargar la imagen del área.")).toBeTruthy();
});

it("el texto de las áreas no se interpreta como HTML", () => {
  const description = '<script>alert(1)</script><img src=x onerror="alert(2)">';
  render(<VisitorMapViewer map={{ ...demoVisitorMap, areas: [{ ...demoVisitorMap.areas[0], description, imageSrc: null }] }} />);
  fireEvent.click(screen.getByRole("button", { name: /01.*Recepción/ }));
  expect(screen.getByText(description)).toBeTruthy();
  expect(document.querySelector("script")).toBeNull();
});

it("dos instancias del dibujo tienen identificadores de rejilla independientes", () => {
  const { container } = render(<><MapDrawing map={demoVisitorMap} areas={[]} /><MapDrawing map={demoVisitorMap} areas={[]} /></>);
  const ids = [...container.querySelectorAll("pattern")].map((node) => node.id);
  expect(new Set(ids).size).toBe(2);
});

it("no ofrece selección para figuras sin información de área disponible", () => {
  const map: VisitorMapData = { ...demoVisitorMap, areas: [] };
  render(<VisitorMapViewer map={map} />);
  expect(screen.queryByRole("button", { name: /Seleccionar área/ })).toBeNull();
});
