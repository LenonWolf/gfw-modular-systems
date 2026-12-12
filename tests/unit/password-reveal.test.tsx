// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { Field } from "@/components/onboarding/forms";

afterEach(() => { cleanup(); vi.useRealTimers(); });

function Harness() {
  const [value, setValue] = useState("secreta");
  return <Field id="contraseniaAdmin" type="password" value={value} onChange={setValue} onBlur={() => {}} />;
}
const input = () => screen.getByLabelText("Contraseña", { exact: true }) as HTMLInputElement;

it("pide confirmación antes de mostrar la contraseña y avisa que nadie esté mirando", () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
  expect(input().type).toBe("password");
  const confirm = screen.getByRole("button", { name: "Confirmar mostrar contraseña" });
  const warning = document.getElementById(confirm.getAttribute("aria-describedby")!);
  expect(warning?.textContent).toMatch(/nadie esté viendo tu pantalla/);
  expect(screen.getByRole("status").textContent).toMatch(/nadie esté viendo/);
  fireEvent.click(confirm);
  expect(input().type).toBe("text");
  expect(screen.queryByText(/nadie esté viendo/)).toBeNull();
});

it("ocultar es inmediato y vuelve a pedir confirmación la siguiente vez", () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirmar mostrar contraseña" }));
  fireEvent.click(screen.getByRole("button", { name: "Ocultar contraseña" }));
  expect(input().type).toBe("password");
  fireEvent.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
  expect(input().type).toBe("password");
});

it("cancela la confirmación al salir del botón o tras 8 segundos", () => {
  vi.useFakeTimers();
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
  fireEvent.blur(screen.getByRole("button", { name: "Confirmar mostrar contraseña" }));
  expect(screen.getByRole("button", { name: "Mostrar contraseña" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
  act(() => { vi.advanceTimersByTime(8000); });
  expect(screen.getByRole("button", { name: "Mostrar contraseña" })).toBeTruthy();
  expect(input().type).toBe("password");
});
