// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SelectionSizeControl } from "@/components/map/selection-size-control";

describe("SelectionSizeControl", () => {
  afterEach(cleanup);

  it("muestra el tamaño actual y permite cambiar ancho y alto", () => {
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
    expect(onSubmit).toHaveBeenCalledTimes(1);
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
