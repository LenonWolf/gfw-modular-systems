// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import RouteError from "@/app/error";
import GlobalError from "@/app/global-error";
import NotFound from "@/app/not-found";
import PanelLoading from "@/app/panel/loading";
import { RouteState } from "@/components/ui/route-state";

vi.mock("@/app/globals.css", () => ({}));
afterEach(cleanup);

const secret = Object.assign(new Error("PrismaClientKnownRequestError: connect ECONNREFUSED 10.0.0.5:5432"), { digest: "abc" });

it("la pantalla de error no muestra detalles técnicos y permite reintentar", () => {
  const retry = vi.fn();
  render(<RouteError error={secret} retry={retry} />);
  const alert = screen.getByRole("alert");
  expect(alert.textContent).toMatch(/Algo salió mal/);
  expect(document.body.textContent).not.toMatch(/Prisma|ECONNREFUSED|5432|abc/);
  const reintentar = screen.getByRole("button", { name: "Reintentar" });
  // variante primaria del Button de la biblioteca: fondo #315C48 y texto #A4F4CF
  expect(reintentar.style.backgroundColor).toBe("rgb(49, 92, 72)");
  expect(reintentar.style.color).toBe("rgb(164, 244, 207)");
  fireEvent.click(reintentar);
  expect(retry).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("link", { name: "Volver al inicio" }).getAttribute("href")).toBe("/");
});

it("el error global define su propio documento en español con la marca", () => {
  const html = renderToStaticMarkup(<GlobalError error={secret} retry={() => {}} />);
  expect(html).toMatch(/^<html lang="es-MX">/);
  expect(html).toContain("bg-sage");
  expect(html).toContain("Reintentar");
  expect(html).not.toMatch(/Prisma|ECONNREFUSED/);
});

it("la página no encontrada ofrece volver al inicio o al panel", () => {
  render(<NotFound />);
  expect(screen.getByRole("heading", { level: 1, name: "Esta página no existe" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Volver al inicio" }).getAttribute("href")).toBe("/");
  expect(screen.getByRole("link", { name: "Ir al panel" }).getAttribute("href")).toBe("/panel");
});

it("la carga del panel se anuncia como estado y respeta el movimiento reducido", () => {
  render(<PanelLoading />);
  const status = screen.getByRole("status");
  expect(status.textContent).toMatch(/Cargando tu panel/);
  expect(status.querySelector(".motion-reduce\\:animate-none")).toBeTruthy();
});

it("sin landmark no anida un segundo <main>", () => {
  render(<main><RouteState kind="loading" landmark={false} brand={false} title="Cargando" description="Un momento." /></main>);
  expect(document.querySelectorAll("main")).toHaveLength(1);
});
