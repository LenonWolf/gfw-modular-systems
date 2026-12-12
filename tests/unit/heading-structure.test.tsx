// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithQueryClient as render } from "./query-test-utils";
import Link from "next/link";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("next-auth/react", () => ({ signIn: vi.fn(), getSession: vi.fn(), signOut: vi.fn() }));
vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: ReactNode; href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));
vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} />,
}));

import { AuthShell } from "@/components/onboarding/visuals";
import { LoginForm, RegistrationForm } from "@/components/onboarding/forms";
import { RequestForm } from "@/components/password-recovery/request-form";
import { VerifyCodeForm } from "@/components/password-recovery/verify-code-form";
import { NewPasswordForm } from "@/components/password-recovery/new-password-form";
import { ActivarCuentaForm } from "@/components/auth/activar-cuenta-form";
import { AreaInfoClient } from "@/app/mapa/areas/[id]/area-info-client";
import { CompanyPanel } from "@/components/panel/company-panel";
import { demoResources, previewIdentity } from "@/components/panel/panel-data";
import { createAreaRecord, shapeSnapshot, upsertArea } from "@/lib/mapas/area-storage";
import PrivacyNoticePage from "@/app/aviso-de-privacidad/page";
import TermsPage from "@/app/condiciones-de-uso/page";
import OfflinePage from "@/app/offline/page";

// Un único h1 y sin saltos: el primer encabezado es h1 y ninguno baja más de un nivel.
function expectHierarchy() {
  const levels = screen.getAllByRole("heading").map((h) => Number(h.tagName.slice(1)));
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(levels[0]).toBe(1);
  levels.forEach((level, i) => {
    if (i > 0) expect(level, `encabezados ${levels.join(",")}`).toBeLessThanOrEqual(levels[i - 1] + 1);
  });
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("un único h1 por vista", () => {
  it.each([
    ["/iniciar-sesion", () => <AuthShell><LoginForm /></AuthShell>],
    ["/registro", () => <AuthShell register><RegistrationForm /></AuthShell>],
    ["/recuperar-contrasena", () => <AuthShell><RequestForm /></AuthShell>],
    ["/recuperar-contrasena/verificar", () => <AuthShell><VerifyCodeForm maskedEmail="a***@empresa.mx" /></AuthShell>],
    ["/recuperar-contrasena/nueva", () => <AuthShell><NewPasswordForm /></AuthShell>],
    ["/activar-cuenta", () => <AuthShell><ActivarCuentaForm token="" /></AuthShell>],
    ["/aviso-de-privacidad", () => <PrivacyNoticePage />],
    ["/condiciones-de-uso", () => <TermsPage />],
    ["/offline", () => <OfflinePage />],
  ])("%s", (_ruta, vista) => {
    render(vista());
    expectHierarchy();
  });

  it("/mapa/areas/[id]", () => {
    const area = createAreaRecord({
      name: "Recepción",
      shape: shapeSnapshot({ kind: "square", points: [0, 0, 100, 0, 100, 100, 0, 100] }),
    });
    upsertArea(area);
    render(<AreaInfoClient areaId={area.id} />);
    expectHierarchy();
  });

  it("/panel: cada sección tiene su h1 y los títulos internos son h2 o menores", async () => {
    render(<CompanyPanel identity={previewIdentity} resources={demoResources} preview sessionAction={<Link href="/">Volver al inicio</Link>} companyLogo={<span>OE</span>} />);
    for (const seccion of ["Resumen", "Mapas y áreas", "Módulos informativos", "Bitácora", "Empresa y cuenta"]) {
      if (seccion !== "Resumen") fireEvent.click(screen.getAllByRole("button", { name: seccion })[0]);
      await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: seccion })).toBeTruthy());
      expectHierarchy();
    }
  });
});
