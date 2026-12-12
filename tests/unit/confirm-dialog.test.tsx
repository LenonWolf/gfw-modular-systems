// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

// jsdom no calcula layout: el Modal descarta los elementos sin rectángulos al buscar enfocables
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function Harness({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" onClick={() => setOpen(true)}>Nuevo mapa</button>
    <ConfirmDialog open={open} title="¿Crear un mapa nuevo?" description="Los cambios sin guardar se descartarán." confirmLabel="Crear mapa nuevo"
      onConfirm={() => { setOpen(false); onConfirm(); }} onCancel={() => { setOpen(false); onCancel(); }} />
  </>;
}

function abrir() {
  const onConfirm = vi.fn(), onCancel = vi.fn();
  render(<Harness onConfirm={onConfirm} onCancel={onCancel} />);
  const opener = screen.getByRole("button", { name: "Nuevo mapa" });
  opener.focus(); fireEvent.click(opener);
  return { onConfirm, onCancel, opener };
}

it("usa el Modal de la biblioteca, nombra la consecuencia y enfoca Cancelar", () => {
  abrir();
  const dialog = screen.getByRole("dialog", { name: "¿Crear un mapa nuevo?" });
  expect(dialog.getAttribute("aria-modal")).toBe("true");
  const descripcion = document.getElementById(dialog.getAttribute("aria-describedby") ?? "");
  expect(descripcion?.textContent).toBe("Los cambios sin guardar se descartarán.");
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancelar" }));
});

it("Cancelar no ejecuta la acción y devuelve el foco al botón que lo abrió", () => {
  const { onConfirm, onCancel, opener } = abrir();
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(opener);
});

it("Escape cuenta como cancelar y devuelve el foco", () => {
  const { onConfirm, onCancel, opener } = abrir();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(opener);
});

it("Tab y Shift+Tab no sacan el foco del diálogo", () => {
  abrir();
  const cancelar = screen.getByRole("button", { name: "Cancelar" });
  const confirmar = screen.getByRole("button", { name: "Crear mapa nuevo" });
  confirmar.focus();
  fireEvent.keyDown(document, { key: "Tab" });
  expect(document.activeElement).toBe(cancelar);
  fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
  expect(document.activeElement).toBe(confirmar);
});

it("confirma una sola vez sin disparar la cancelación", () => {
  const { onConfirm, onCancel } = abrir();
  const confirmar = screen.getByRole("button", { name: "Crear mapa nuevo" });
  fireEvent.click(confirmar);
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(onCancel).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog")).toBeNull();
});
