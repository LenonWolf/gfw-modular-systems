// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { renderWithQueryClient as render } from "./query-test-utils";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("next-auth/react", () => ({
  getSession: mocks.getSession,
  signIn: mocks.signIn,
  signOut: mocks.signOut,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

import { SessionTimeoutGuard } from "@/components/auth/session-timeout-guard";

const account = "admin@example.com";
const page = (expiraEn: number, revalidableHasta: number) => (
  <SessionTimeoutGuard
    correo={account}
    expiraEn={expiraEn}
    revalidableHasta={revalidableHasta}
  >
    <div>Mapa sin guardar</div>
  </SessionTimeoutGuard>
);

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-30T06:00:00.000Z"));
  mocks.signIn.mockResolvedValue({ ok: true, error: null });
  mocks.signOut.mockResolvedValue(undefined);
  mocks.getSession.mockImplementation(async () => ({
    user: { idAdmin: "admin-1", email: account },
    invalido: false,
    authError: false,
    expiraEn: Date.now() + 60_000,
    revalidableHasta: Date.now() + 2 * 60 * 60 * 1000,
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("abre un diálogo bloqueante al expirar y mantiene montados los hijos", async () => {
  const { container } = render(
    page(Date.now() + 1000, Date.now() + 2 * 60 * 60 * 1000),
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(container.firstElementChild?.hasAttribute("inert")).toBe(false);

  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });

  const dialog = screen.getByRole("dialog") as HTMLDialogElement;
  expect(dialog.open).toBe(true);
  expect(screen.getByText("Mapa sin guardar")).toBeTruthy();
  expect(container.firstElementChild?.hasAttribute("inert")).toBe(true);
  expect(document.activeElement).toBe(screen.getByLabelText("Contraseña"));
  expect(
    (screen.getByLabelText("Cuenta actual") as HTMLInputElement).autocomplete,
  ).toBe("username");

  const cancel = new Event("cancel", { cancelable: true });
  fireEvent(dialog, cancel);
  expect(cancel.defaultPrevented).toBe(true);
  expect(dialog.open).toBe(true);

  act(() => {
    dialog.close();
    fireEvent(dialog, new Event("close"));
  });
  expect(dialog.open).toBe(true);
});

it("revalida con NextAuth, actualiza ambos vencimientos y cierra el diálogo", async () => {
  render(page(Date.now() + 1000, Date.now() + 2 * 60 * 60 * 1000));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });

  fireEvent.change(screen.getByLabelText("Contraseña"), {
    target: { value: "password-existing" },
  });
  await act(async () => {
    fireEvent.submit(screen.getByLabelText("Contraseña").closest("form")!);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });

  expect(mocks.getSession).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(mocks.signIn).toHaveBeenCalledWith("revalidar", {
    contraseniaAdmin: "password-existing",
    redirect: false,
  });
  expect(screen.getByText("Mapa sin guardar")).toBeTruthy();
});

it("asocia el rechazo de NextAuth al campo de contraseña sin reconsultar la sesión", async () => {
  mocks.signIn.mockResolvedValueOnce({ ok: false, error: "CredentialsSignin" });
  render(page(Date.now() + 1000, Date.now() + 2 * 60 * 60 * 1000));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });

  const password = screen.getByLabelText("Contraseña");
  fireEvent.change(password, { target: { value: "password-existing" } });
  await act(async () => {
    fireEvent.submit(password.closest("form")!);
    for (let index = 0; index < 8; index++) await Promise.resolve();
  });

  expect(
    screen.getByText("Contraseña incorrecta o cuenta bloqueada temporalmente."),
  ).toBeTruthy();
  expect(password.getAttribute("aria-invalid")).toBe("true");
  expect(password.getAttribute("aria-describedby")).toBe("revalidar-error");
  expect(mocks.getSession).not.toHaveBeenCalled();
  expect(mocks.signOut).not.toHaveBeenCalled();
});

it("cierra sesión manualmente y navega al inicio de sesión", async () => {
  render(page(Date.now() - 1, Date.now() + 2 * 60 * 60 * 1000));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });

  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));
    await Promise.resolve();
  });

  expect(mocks.signOut).toHaveBeenCalledWith({ redirect: false });
  expect(mocks.replace).toHaveBeenCalledWith("/iniciar-sesion");
});

it("cierra la sesión al alcanzar el límite absoluto de revalidación", async () => {
  render(page(Date.now() + 500, Date.now() + 1000));

  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });

  expect(mocks.signOut).toHaveBeenCalledWith({ redirect: false });
  expect(mocks.replace).toHaveBeenCalledWith("/iniciar-sesion");
});

it("valida la sesión al restaurar desde bfcache y cierra si ya expiró", async () => {
  mocks.getSession.mockResolvedValueOnce({
    user: { idAdmin: "admin-1", email: account },
    invalido: false,
    authError: false,
    expiraEn: Date.now() - 1,
    revalidableHasta: Date.now() + 60_000,
  });
  render(page(Date.now() + 60_000, Date.now() + 2 * 60 * 60 * 1000));
  const event = new Event("pageshow");
  Object.defineProperty(event, "persisted", { value: true });

  await act(async () => {
    window.dispatchEvent(event);
    await Promise.resolve();
    await Promise.resolve();
  });

  expect(mocks.getSession).toHaveBeenCalledTimes(1);
  expect(mocks.signOut).toHaveBeenCalledWith({ redirect: false });
  expect(mocks.replace).toHaveBeenCalledWith("/iniciar-sesion");
});

it("cierra la sesión al restaurar desde bfcache sin una sesión válida", async () => {
  mocks.getSession.mockResolvedValueOnce(null);
  render(page(Date.now() + 60_000, Date.now() + 2 * 60 * 60 * 1000));
  const event = new Event("pageshow");
  Object.defineProperty(event, "persisted", { value: true });

  await act(async () => {
    window.dispatchEvent(event);
    await Promise.resolve();
    await Promise.resolve();
  });

  expect(mocks.getSession).toHaveBeenCalledTimes(1);
  expect(mocks.signOut).toHaveBeenCalledWith({ redirect: false });
  expect(mocks.replace).toHaveBeenCalledWith("/iniciar-sesion");
});

it("usa botones de la biblioteca y Continuar sesión muestra el estado de carga", async () => {
  let resolver!: (value: { ok: boolean; error: null }) => void;
  mocks.signIn.mockImplementation(() => new Promise((r) => { resolver = r; }));
  render(page(Date.now() + 1000, Date.now() + 2 * 60 * 60 * 1000));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1000);
  });

  const continuar = screen.getByRole("button", { name: "Continuar sesión" }) as HTMLButtonElement;
  const cerrar = screen.getByRole("button", { name: "Cerrar sesión" }) as HTMLButtonElement;
  // los botones del componente de la biblioteca llevan aria-busy y estilos en línea con la paleta
  expect(continuar.getAttribute("aria-busy")).toBe("false");
  expect(cerrar.style.border).toContain("solid");

  fireEvent.change(screen.getByLabelText("Contraseña"), { target: { value: "password-existing" } });
  await act(async () => {
    fireEvent.submit(screen.getByLabelText("Contraseña").closest("form")!);
    await Promise.resolve();
  });
  const ocupado = screen.getByRole("button", { name: /Verificando/ }) as HTMLButtonElement;
  expect(ocupado.getAttribute("aria-busy")).toBe("true");
  expect(ocupado.disabled).toBe(true);
  expect(cerrar.disabled).toBe(true);
  // sigue abierto: Escape no lo descarta mientras se verifica
  const escape = new Event("cancel", { cancelable: true });
  fireEvent(screen.getByRole("dialog"), escape);
  expect(escape.defaultPrevented).toBe(true);

  await act(async () => {
    resolver({ ok: true, error: null });
    await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  });
  expect(screen.queryByRole("dialog")).toBeNull();
});
