import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  account: vi.fn(),
  findFirst: vi.fn(),
  lastInvitation: vi.fn(),
  emit: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  default: {
    administrador: { findFirst: mocks.findFirst },
    invitacionAdmin: { findFirst: mocks.lastInvitation },
  },
}));
vi.mock("@/lib/server/session", () => ({ authorizedAccount: mocks.account }));
vi.mock("@/lib/server/invitacion", () => ({ emitirInvitacion: mocks.emit }));

import { POST } from "@/app/api/administradores/[id]/reenviar-invitacion/route";
import { limpiarMemoriaRateLimitAdmin } from "@/app/api/administradores/route";

const ORIGEN = "http://localhost:3000";
const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const TARGET_ID = "22222222-2222-4222-8222-222222222222";
const ADMIN_SESSION = {
  idAdmin: ADMIN_ID,
  rolAdmin: "ADMIN_EMPRESA",
  empresa: {
    idEmp: "99999999-9999-4999-8999-999999999999",
    razonSocial: "Empresa Demo",
  },
};
const objetivo = {
  idAdmin: TARGET_ID,
  nombreAdmin: "Operador Pendiente",
  correoAdmin: "operador@empresa.test",
  rolAdmin: "OPERADOR",
  esEncargado: false,
  cuentaActivada: false,
};

function request(id = TARGET_ID, origin = ORIGEN) {
  return new Request(`${ORIGEN}/api/administradores/${id}/reenviar-invitacion`, {
    method: "POST",
    headers: { origin },
  });
}

function context(id = TARGET_ID) {
  return { params: Promise.resolve({ id }) };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXTAUTH_URL", ORIGEN);
  limpiarMemoriaRateLimitAdmin();
  mocks.account.mockResolvedValue(ADMIN_SESSION);
  mocks.findFirst.mockResolvedValue(objetivo);
  mocks.lastInvitation.mockResolvedValue({
    creadoEn: new Date(Date.now() - 61_000),
  });
  mocks.emit.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/administradores/[id]/reenviar-invitacion", () => {
  it("aplica las validaciones de origen, rol, empresa, jerarquía, titular y cuenta propia", async () => {
    expect((await POST(request(TARGET_ID, "https://evil.example"), context())).status).toBe(403);

    mocks.account.mockResolvedValueOnce(null);
    expect((await POST(request(), context())).status).toBe(401);

    mocks.account.mockResolvedValueOnce({ ...ADMIN_SESSION, rolAdmin: "OPERADOR" });
    expect((await POST(request(), context())).status).toBe(403);

    expect((await POST(request(ADMIN_ID), context(ADMIN_ID))).status).toBe(403);

    mocks.findFirst.mockResolvedValueOnce(null);
    expect((await POST(request(), context())).status).toBe(404);
    expect(mocks.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          idAdmin: TARGET_ID,
          idEmp: ADMIN_SESSION.empresa.idEmp,
        },
      }),
    );

    mocks.findFirst.mockResolvedValueOnce({ ...objetivo, esEncargado: true });
    expect((await POST(request(), context())).status).toBe(403);

    mocks.findFirst.mockResolvedValueOnce({ ...objetivo, rolAdmin: "ADMIN_EMPRESA" });
    expect((await POST(request(), context())).status).toBe(403);

    expect(mocks.emit).not.toHaveBeenCalled();
  });

  it("rechaza cuentas activadas y aplica cooldown de 60 segundos", async () => {
    mocks.findFirst.mockResolvedValueOnce({ ...objetivo, cuentaActivada: true });
    expect((await POST(request(), context())).status).toBe(409);

    mocks.lastInvitation.mockResolvedValueOnce({
      creadoEn: new Date(Date.now() - 30_000),
    });
    const response = await POST(request(), context());
    expect(response.status).toBe(429);
    expect(mocks.emit).not.toHaveBeenCalled();
  });

  it("reenvía una invitación a una cuenta pendiente tras el cooldown", async () => {
    const response = await POST(request(), context());

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");
    expect(await response.json()).toEqual({ ok: true });
    expect(mocks.lastInvitation).toHaveBeenCalledWith({
      where: { idAdmin: TARGET_ID },
      orderBy: { creadoEn: "desc" },
      select: { creadoEn: true },
    });
    expect(mocks.emit).toHaveBeenCalledWith({
      idAdmin: TARGET_ID,
      idEmp: ADMIN_SESSION.empresa.idEmp,
      nombreAdmin: "Operador Pendiente",
      correoAdmin: "operador@empresa.test",
      razonSocial: "Empresa Demo",
      idActor: ADMIN_ID,
      accionBitacora: "INVITACION_REENVIADA",
    });
  });
});
