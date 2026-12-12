// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SelectionSizeControl } from "@/components/map/selection-size-control";

describe("SelectionSizeControl", () => {
  afterEach(cleanup);

  it("muestra el tamaño actual y permite cambiar ancho y alto", async () => {
    const onDraftChange = vi.fn();
    const onSubmit = vi.fn();
    render(
      <SelectionSizeControl
        currentWidth={120}
        currentHeight={80}
        draft={{ width: "120", height: "80" }}
        onDraftChange={onDraftChange}
        onSubmit={onSubmit}
      />
    );

    expect(screen.getByRole("region", { name: "Tamaño de la selección" })).toBeTruthy();
    expect(screen.getByText("Actual: 120 × 80 px")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Ancho (X)"), { target: { value: "200" } });
    expect(onDraftChange).toHaveBeenCalledWith({ width: "200", height: "80" });

    fireEvent.submit(screen.getByRole("button", { name: "Aplicar tamaño" }).closest("form")!);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ width: "200", height: "80" }));
  });

  it("valida y enfoca el primer tamaño inválido", async () => {
    render(
      <SelectionSizeControl
        currentWidth={null}
        currentHeight={null}
        draft={{ width: "", height: "" }}
        onDraftChange={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    const form = screen.getByRole("button", { name: "Aplicar tamaño" }).closest("form")!;
    fireEvent.submit(form);

    await waitFor(() => {
      const width = screen.getByLabelText("Ancho (X)");
      const describedBy = width.getAttribute("aria-describedby")!.split(" ");
      expect(width.getAttribute("aria-invalid")).toBe("true");
      expect(document.activeElement).toBe(width);
      expect(document.getElementById(describedBy[describedBy.length - 1])?.getAttribute("role")).toBe("alert");
    });
  });

  it("restablece los valores cuando cambia la selección", async () => {
    const { rerender } = render(
      <SelectionSizeControl
        currentWidth={120}
        currentHeight={80}
        draft={{ width: "120", height: "80" }}
        onDraftChange={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    fireEvent.change(screen.getByLabelText("Ancho (X)"), { target: { value: "200" } });

    rerender(
      <SelectionSizeControl
        currentWidth={300}
        currentHeight={180}
        draft={{ width: "300", height: "180" }}
        onDraftChange={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText("Ancho (X)")).toHaveProperty("value", "300");
      expect(screen.getByLabelText("Alto (Y)")).toHaveProperty("value", "180");
    });
  });

  it("deshabilita los campos cuando no hay selección", () => {
    render(
      <SelectionSizeControl
        currentWidth={null}
        currentHeight={null}
        draft={{ width: "", height: "" }}
        disabled
        onDraftChange={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    expect(screen.getByText("Sin selección")).toBeTruthy();
    expect(screen.getByLabelText("Ancho (X)")).toHaveProperty("disabled", true);
    expect(screen.getByLabelText("Alto (Y)")).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Aplicar tamaño" })).toHaveProperty(
      "disabled",
      true
    );
  });
});
