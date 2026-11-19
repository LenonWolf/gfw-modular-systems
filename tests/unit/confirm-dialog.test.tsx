// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

afterEach(cleanup);

function Harness({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" onClick={() => setOpen(true)}>Nuevo mapa</button>
    <ConfirmDialog open={open} title="¿Crear un mapa nuevo?" description="Los cambios sin guardar se descartarán." confirmLabel="Crear mapa nuevo"
      onConfirm={() => { setOpen(false); onConfirm(); }} onCancel={() => { setOpen(false); onCancel(); }} />
  </>;
}

it("enfoca Cancelar al abrir, nombra la consecuencia y devuelve el foco al cancelar", () => {
  const onConfirm = vi.fn(), onCancel = vi.fn();
  render(<Harness onConfirm={onConfirm} onCancel={onCancel} />);
  const opener = screen.getByRole("button", { name: "Nuevo mapa" });
  opener.focus(); fireEvent.click(opener);
  const dialog = screen.getByRole("dialog", { name: "¿Crear un mapa nuevo?" });
  expect(dialog.getAttribute("aria-describedby")).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancelar" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(opener);
});

it("cerrar el diálogo (Escape) cuenta como cancelar", () => {
  const onConfirm = vi.fn(), onCancel = vi.fn();
  render(<Harness onConfirm={onConfirm} onCancel={onCancel} />);
  fireEvent.click(screen.getByRole("button", { name: "Nuevo mapa" }));
  (screen.getByRole("dialog") as HTMLDialogElement).close();
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();
});

it("confirma una sola vez sin disparar la cancelación", () => {
  const onConfirm = vi.fn(), onCancel = vi.fn();
  render(<Harness onConfirm={onConfirm} onCancel={onCancel} />);
  fireEvent.click(screen.getByRole("button", { name: "Nuevo mapa" }));
  fireEvent.click(screen.getByRole("button", { name: "Crear mapa nuevo" }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(onCancel).not.toHaveBeenCalled();
});
