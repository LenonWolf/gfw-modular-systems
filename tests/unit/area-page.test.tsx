// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AreaInfoClient } from "@/app/mapa/areas/[id]/area-info-client";
import {
  createAreaRecord,
  getArea,
  shapeSnapshot,
  upsertArea,
} from "@/lib/mapas/area-storage";

vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => (
    <span role="img" aria-label={alt} />
  ),
}));

const image = "data:image/webp;base64,AAAA";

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

afterEach(cleanup);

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

it("saves description changes in local storage", () => {
  const area = seed("Sala");
  render(<AreaInfoClient areaId={area.id} />);

  fireEvent.change(screen.getByLabelText("Descripción"), {
    target: { value: "  Nueva descripción  " },
  });
  fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

  expect(screen.getAllByRole("status").map((node) => node.textContent).join(" ")).toContain("guardada");
  expect(getArea(area.id)?.description).toBe("Nueva descripción");
});

it("muestra el error de nombre junto al campo y lo enfoca", () => {
  const area = seed("Sala");
  render(<AreaInfoClient areaId={area.id} />);
  const input = screen.getByLabelText("Nombre del área") as HTMLInputElement;
  fireEvent.change(input, { target: { value: "   " } });
  fireEvent.submit(input.closest("form")!);
  expect(input.getAttribute("aria-invalid")).toBe("true");
  const error = document.getElementById(input.getAttribute("aria-describedby")!);
  expect(error?.textContent).toMatch(/Escribe un nombre para el área/);
  expect(document.activeElement).toBe(input);
  expect(getArea(area.id)?.name).toBe("Sala");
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
