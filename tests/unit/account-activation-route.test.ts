import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  limit: vi.fn(),
  verify: vi.fn(),
  activate: vi.fn(),
}));

vi.mock("next/headers", () => ({ cookies: async () => ({}) }));
vi.mock("@/lib/server/rate-limit", () => ({
  dentroDelLimite: mocks.limit,
  ipDe: () => "203.0.113.8",
}));
vi.mock("@/lib/server/invitacion", () => ({
  verificarTokenInvitacion: mocks.verify,
  activarCuenta: mocks.activate,
}));

import {
  GET,
  POST,
} from "@/app/api/auth/activar-cuenta/route";

const ORIGEN = "http://localhost:3000";
const DATOS = {
  token: "invite-token",
  nuevaContrasenia: "Una frase segura de prueba 2026!",
  confirmarContrasenia: "Una frase segura de prueba 2026!",
};

function postRequest(
  body: unknown,
  options: { origin?: string; contentType?: string } = {},
) {
  return new Request(`${ORIGEN}/api/auth/activar-cuenta`, {
    method: "POST",
    headers: {
      origin: options.origin ?? ORIGEN,
      "Content-Type": options.contentType ?? "application/json",
    },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXTAUTH_URL", ORIGEN);
  mocks.limit.mockResolvedValue(true);
  mocks.verify.mockResolvedValue({
    valido: true,
    nombreAdmin: "Regina",
    empresa: "Empresa Demo",
  });
  mocks.activate.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/auth/activar-cuenta", () => {
  it("consulta el token bajo límite por IP y no almacena la respuesta", async () => {
    const response = await GET(
      new Request(`${ORIGEN}/api/auth/activar-cuenta?token=invite-token`),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");
    expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
    expect(await response.json()).toEqual({
      valido: true,
      nombreAdmin: "Regina",
      empresa: "Empresa Demo",
    });
    expect(mocks.limit).toHaveBeenCalledWith("activar", "203.0.113.8", 20);
    expect(mocks.verify).toHaveBeenCalledWith("invite-token");
  });

  it("devuelve invitación inválida si falta el token y aplica 429 al superar el límite", async () => {
    const missingToken = await GET(new Request(`${ORIGEN}/api/auth/activar-cuenta`));
    expect(await missingToken.json()).toEqual({ valido: false });
    expect(mocks.verify).not.toHaveBeenCalled();

    mocks.limit.mockResolvedValueOnce(false);
    const limited = await GET(
      new Request(`${ORIGEN}/api/auth/activar-cuenta?token=invite-token`),
    );
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");
    expect(mocks.verify).not.toHaveBeenCalled();
  });
});

describe("POST /api/auth/activar-cuenta", () => {
  it("valida el contrato y activa la cuenta bajo límite por IP", async () => {
    const response = await POST(postRequest(DATOS));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");
    expect(await response.json()).toEqual({ ok: true });
    expect(mocks.limit).toHaveBeenCalledWith("activar", "203.0.113.8", 20);
    expect(mocks.activate).toHaveBeenCalledWith(DATOS.token, DATOS.nuevaContrasenia);
  });

  it("rechaza campos extra, origen ajeno y solicitudes sobre el límite", async () => {
    expect(
      (await POST(postRequest({ ...DATOS, idAdmin: "manipulado" }))).status,
    ).toBe(400);
    expect(mocks.activate).not.toHaveBeenCalled();

    expect(
      (await POST(postRequest(DATOS, { origin: "https://evil.example" }))).status,
    ).toBe(403);
    expect(mocks.limit).toHaveBeenCalledTimes(1);

    mocks.limit.mockResolvedValueOnce(false);
    const limited = await POST(postRequest(DATOS));
    expect(limited.status).toBe(429);
    expect(mocks.activate).not.toHaveBeenCalled();
  });
});
