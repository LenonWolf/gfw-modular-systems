// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { StatusMessage } from "@/components/ui/status-message";

afterEach(cleanup);

it("anuncia los errores como alerta con icono y estilo de error", () => {
  render(<StatusMessage message={{ tone: "error", text: "No se pudo guardar el mapa." }}><button type="button">Reintentar</button></StatusMessage>);
  const alert = screen.getByRole("alert");
  expect(alert.textContent).toContain("No se pudo guardar el mapa.");
  expect(alert.querySelector("svg")).toBeTruthy();
  expect(alert.querySelector(".bg-error-surface")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe("");
  expect(screen.getByRole("button", { name: "Reintentar" })).toBeTruthy();
});

it("anuncia éxito y progreso en la región de estado", () => {
  const { rerender } = render(<StatusMessage message={{ tone: "success", text: "Mapa guardado correctamente." }} />);
  expect(screen.getByRole("status").textContent).toBe("Mapa guardado correctamente.");
  expect(screen.getByRole("status").querySelector(".bg-mint")).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toBe("");
  rerender(<StatusMessage message={{ tone: "progress", text: "Guardando…" }} />);
  expect(screen.getByRole("status").querySelector(".motion-reduce\\:animate-none")).toBeTruthy();
});

it("mantiene las regiones vivas aunque no haya mensaje", () => {
  render(<StatusMessage message={null} />);
  expect(screen.getByRole("status")).toBeTruthy();
  expect(screen.getByRole("alert")).toBeTruthy();
});
