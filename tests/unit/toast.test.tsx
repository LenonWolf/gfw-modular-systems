// @vitest-environment jsdom
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderWithQueryClient } from "./query-test-utils";

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  getSession: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  pathname: "/iniciar-sesion",
  registerAccount: vi.fn(),
}));

vi.mock("next-auth/react", () => ({
  signIn: mocks.signIn,
  getSession: mocks.getSession,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
  usePathname: () => mocks.pathname,
}));

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/client/registration", () => ({
  registerAccount: mocks.registerAccount,
  RegistrationFailure: class RegistrationFailure extends Error {
    fields: Record<string, string>;
    constructor(message: string, fields: Record<string, string> = {}) {
      super(message);
      this.fields = fields;
    }
  },
}));

import {
  FLASH_TOAST_STORAGE_KEY,
  TOAST_DURATION_MS,
  ToastViewport,
  dismissToast,
  queueFlashToast,
  showToast,
} from "@/components/ui/toast";
import { LoginForm, RegistrationForm } from "@/components/onboarding/forms";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.pathname = "/iniciar-sesion";
  mocks.signIn.mockResolvedValue({ ok: true, error: null });
  mocks.getSession.mockResolvedValue({ user: { idAdmin: "admin-1" } });
  mocks.registerAccount.mockResolvedValue(undefined);
  window.sessionStorage.clear();
  dismissToast();
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
});

afterEach(() => {
  cleanup();
  dismissToast();
  window.sessionStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Sistema de notificaciones Toast", () => {
  it("muestra un toast accesible, permite cerrarlo manualmente y se auto-oculta tras el temporizador", () => {
    vi.useFakeTimers();
    render(<ToastViewport />);

    act(() => {
      showToast({
        title: "Cuenta creada exitosamente",
        description: "Ya puedes iniciar sesión con tu cuenta de administrador.",
      });
    });

    const region = screen.getByRole("status");
    expect(region.getAttribute("aria-live")).toBe("polite");
    expect(screen.getByText("Cuenta creada exitosamente")).toBeTruthy();
    expect(
      screen.getByText("Ya puedes iniciar sesión con tu cuenta de administrador."),
    ).toBeTruthy();

    // Auto-cierre tras TOAST_DURATION_MS
    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MS + 50);
    });
    expect(screen.queryByText("Cuenta creada exitosamente")).toBeNull();

    // Cierre manual
    act(() => {
      showToast({ title: "Inicio de sesión exitoso" });
    });
    expect(screen.getByText("Inicio de sesión exitoso")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar notificación" }));
    expect(screen.queryByText("Inicio de sesión exitoso")).toBeNull();
  });

  it("consume el flash toast de sessionStorage resistiendo React Strict Mode y no reaparece al recargar (F5)", () => {
    queueFlashToast({
      title: "Inicio de sesión exitoso",
      description: "Sesión autenticada correctamente.",
    });
    expect(window.sessionStorage.getItem(FLASH_TOAST_STORAGE_KEY)).toBeTruthy();

    mocks.pathname = "/panel";
    const { unmount } = render(
      <StrictMode>
        <ToastViewport />
      </StrictMode>,
    );

    expect(screen.getByText("Inicio de sesión exitoso")).toBeTruthy();
    expect(window.sessionStorage.getItem(FLASH_TOAST_STORAGE_KEY)).toBeNull();

    // Simulamos que el toast se cierra y el usuario recarga la página con F5
    act(() => {
      dismissToast();
    });
    unmount();

    render(<ToastViewport />);
    expect(screen.queryByText("Inicio de sesión exitoso")).toBeNull();
  });

  it("encola el toast 'Inicio de sesión exitoso' al iniciar sesión y lo muestra al navegar a /panel", async () => {
    const { rerender } = renderWithQueryClient(
      <>
        <LoginForm />
        <ToastViewport />
      </>,
    );

    fireEvent.change(screen.getByLabelText("Correo del administrador"), {
      target: { value: "admin@empresa.com" },
    });
    fireEvent.change(screen.getByLabelText("Contraseña", { exact: true }), {
      target: { value: "ContraseniaValida2026!" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Iniciar sesión/ }));

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith("/panel");
    });
    expect(mocks.getSession).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();

    // Simulamos el cambio de ruta a /panel tras router.replace("/panel")
    mocks.pathname = "/panel";
    rerender(<ToastViewport />);

    await screen.findByText("Inicio de sesión exitoso");
    expect(screen.getByText("Sesión autenticada correctamente.")).toBeTruthy();
    expect(window.sessionStorage.getItem(FLASH_TOAST_STORAGE_KEY)).toBeNull();
  });

  it("dispara el toast 'Cuenta creada exitosamente' al completar el registro de empresa y cuenta", async () => {
    renderWithQueryClient(
      <>
        <RegistrationForm />
        <ToastViewport />
      </>,
    );

    const change = (label: string, value: string) =>
      fireEvent.change(screen.getByLabelText(label, { exact: true }), {
        target: { value },
      });

    change("Razón social", "Empresa Toast SA");
    change("Correo empresarial", "contacto@empresatoast.com");
    change("RFC", "ABC200101AB1");
    change("Giro de la empresa", "Tecnología");
    change("Estado", "16");
    change("Municipio o alcaldía", "16053");
    fireEvent.click(screen.getByRole("button", { name: /Continuar/ }));
    await screen.findByLabelText("Nombre completo");

    change("Nombre completo", "Admin Toast");
    change("Correo del administrador", "admin@empresatoast.com");
    change("Contraseña", "UnaFraseDePruebaSegura1!");
    change("Confirmar contraseña", "UnaFraseDePruebaSegura1!");
    fireEvent.click(screen.getByRole("button", { name: /Crear empresa y cuenta/ }));

    await screen.findByText("Cuenta creada exitosamente");
    expect(
      screen.getByTestId("toast-notification").textContent,
    ).toContain("Cuenta creada exitosamente");
  });
});
