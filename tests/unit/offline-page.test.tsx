// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import OfflinePage from "@/app/offline/page";

describe("offline page", () => {
  afterEach(cleanup);

  it("explains the connection issue and provides retry and home actions", () => {
    render(<OfflinePage />);

    expect(screen.getByRole("main").id).toBe("main-content");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(
      screen.getByRole("heading", { name: "No hay conexión a internet" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reintentar conexión" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ir al inicio" }).getAttribute("href")).toBe("/");
    expect(screen.getByText(/tus datos privados no se guardan/)).toBeTruthy();
  });
});
