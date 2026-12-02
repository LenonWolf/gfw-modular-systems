import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  invitationFindUnique: vi.fn(),
  invitationUpdateMany: vi.fn(),
  invitationCreate: vi.fn(),
  adminUpdate: vi.fn(),
  transaction: vi.fn(),
  audit: vi.fn(),
  mail: vi.fn(),
  hashPassword: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  default: {
    invitacionAdmin: {
      findUnique: mocks.invitationFindUnique,
      updateMany: mocks.invitationUpdateMany,
      create: mocks.invitationCreate,
    },
    administrador: { update: mocks.adminUpdate },
    $transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/audit", () => ({ registrarBitacora: mocks.audit }));
vi.mock("@/lib/server/mailer", () => ({ enviarCorreo: mocks.mail }));
vi.mock("@/lib/password", () => ({ hashPassword: mocks.hashPassword }));

import {
  activarCuenta,
  emitirInvitacion,
  verificarTokenInvitacion,
} from "@/lib/server/invitacion";
import { hashToken } from "@/lib/server/recovery-crypto";

const token = "test-invitation-token";
const invitacionValida = () => ({
  idInv: "invitation-a",
  idAdmin: "admin-a",
  expiraEn: new Date(Date.now() + 60_000),
  usadoEn: null,
  administrador: {
    idAdmin: "admin-a",
    idEmp: "company-a",
    nombreAdmin: "Regina Example",
    correoAdmin: "regina@example.test",
    cuentaActivada: false,
    empresa: { razonSocial: "Empresa <A>", estatusEmp: "ACTIVO" },
  },
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXTAUTH_URL", "https://app.example.test");
  vi.stubEnv("MAIL_FROM_INVITACION", "SCRE <invite@example.test>");
  mocks.invitationFindUnique.mockResolvedValue(invitacionValida());
  mocks.invitationUpdateMany.mockResolvedValue({ count: 1 });
  mocks.invitationCreate.mockResolvedValue({ idInv: "invitation-new" });
  mocks.adminUpdate.mockResolvedValue({});
  mocks.audit.mockResolvedValue(undefined);
  mocks.mail.mockResolvedValue(undefined);
  mocks.hashPassword.mockResolvedValue("bcrypt-hash");
  mocks.transaction.mockImplementation(
    async (operation: (tx: unknown) => Promise<unknown>) =>
      operation({
        invitacionAdmin: {
          findUnique: mocks.invitationFindUnique,
          updateMany: mocks.invitationUpdateMany,
          create: mocks.invitationCreate,
        },
        administrador: { update: mocks.adminUpdate },
      }),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("emitirInvitacion", () => {
  it("invalida enlaces previos, persiste solo el hash, audita y envía el enlace de 24 horas", async () => {
    await emitirInvitacion({
      idAdmin: "admin-a",
      idEmp: "company-a",
      nombreAdmin: "Regina Example",
      correoAdmin: "regina@example.test",
      razonSocial: "Empresa <A>",
      idActor: "actor-a",
      accionBitacora: "INVITACION_ENVIADA",
    });

    expect(mocks.invitationUpdateMany).toHaveBeenCalledWith({
      where: { idAdmin: "admin-a", usadoEn: null },
      data: { usadoEn: expect.any(Date) },
    });
    const sentMail = mocks.mail.mock.calls[0]?.[0];
    const activationUrl = sentMail.texto.match(/https:\/\/\S+/)?.[0];
    expect(activationUrl).toBeTruthy();
    const sentToken = new URL(activationUrl!).searchParams.get("token");
    expect(sentToken).toBeTruthy();
    expect(mocks.invitationCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        idAdmin: "admin-a",
        tokenHash: hashToken(sentToken!),
        expiraEn: expect.any(Date),
      }),
    });
    expect(sentMail).toMatchObject({
      para: "regina@example.test",
      desde: "SCRE <invite@example.test>",
      asunto: "Activa tu cuenta de SCRE by GFW",
    });
    expect(sentMail.texto).toContain("Empresa <A>");
    expect(sentMail.texto).toContain("vence en 24 horas");
    expect(sentMail.texto).toContain("soporte.gfw@gmail.com");
    expect(sentMail.html).toContain("Empresa &lt;A&gt;");

    const auditEntry = mocks.audit.mock.calls[0]?.[0];
    expect(auditEntry).toMatchObject({
      idEmp: "company-a",
      idAdmin: "actor-a",
      accion: "INVITACION_ENVIADA",
    });
    expect(JSON.stringify(auditEntry)).not.toContain(sentToken);
    expect(JSON.stringify(auditEntry)).not.toContain("regina@example.test");
  });
});

describe("verificarTokenInvitacion", () => {
  it("devuelve únicamente el nombre y la empresa para una invitación vigente", async () => {
    expect(await verificarTokenInvitacion(token)).toEqual({
      valido: true,
      nombreAdmin: "Regina Example",
      empresa: "Empresa <A>",
    });
    expect(mocks.invitationFindUnique).toHaveBeenCalledWith({
      where: { tokenHash: hashToken(token) },
      select: expect.objectContaining({
        idInv: true,
        administrador: expect.any(Object),
      }),
    });
  });

  it.each([
    ["usada", { usadoEn: new Date() }],
    ["vencida", { expiraEn: new Date(Date.now() - 1) }],
    ["cuenta activa", { administrador: { ...invitacionValida().administrador, cuentaActivada: true } }],
    ["empresa inactiva", {
      administrador: {
        ...invitacionValida().administrador,
        empresa: { razonSocial: "Empresa <A>", estatusEmp: "INACTIVO" },
      },
    }],
  ])("rechaza una invitación %s", async (_caso, cambios) => {
    mocks.invitationFindUnique.mockResolvedValueOnce({
      ...invitacionValida(),
      ...cambios,
    });
    expect(await verificarTokenInvitacion(token)).toEqual({ valido: false });
  });

  it("no consulta por tokens vacíos o demasiado largos", async () => {
    expect(await verificarTokenInvitacion("")).toEqual({ valido: false });
    expect(await verificarTokenInvitacion("t".repeat(257))).toEqual({ valido: false });
    expect(mocks.invitationFindUnique).not.toHaveBeenCalled();
  });
});

describe("activarCuenta", () => {
  it("consume la invitación una sola vez, activa la cuenta y registra auditoría", async () => {
    await activarCuenta(token, "Una frase segura de prueba 2026!");

    expect(mocks.hashPassword).toHaveBeenCalledWith("Una frase segura de prueba 2026!");
    expect(mocks.invitationUpdateMany).toHaveBeenCalledWith({
      where: {
        idInv: "invitation-a",
        usadoEn: null,
        expiraEn: { gt: expect.any(Date) },
      },
      data: { usadoEn: expect.any(Date) },
    });
    expect(mocks.adminUpdate).toHaveBeenCalledWith({
      where: { idAdmin: "admin-a" },
      data: expect.objectContaining({
        contraseniaAdmin: "bcrypt-hash",
        cuentaActivada: true,
        intentosFallidos: 0,
        bloqueadoHasta: null,
        credencialesActualizadasEn: expect.any(Date),
      }),
    });
    expect(mocks.audit).toHaveBeenCalledWith(
      {
        idEmp: "company-a",
        idAdmin: "admin-a",
        accion: "CUENTA_ACTIVADA",
        entidad: "Administrador",
      },
      expect.any(Object),
    );
  });

  it("rechaza contraseñas que coinciden con el nombre o correo antes de hashear", async () => {
    await expect(activarCuenta(token, "regina example")).rejects.toMatchObject({
      status: 400,
    });
    await expect(activarCuenta(token, "REGINA@EXAMPLE.TEST")).rejects.toMatchObject({
      status: 400,
    });
    expect(mocks.hashPassword).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rechaza una segunda activación cuando el consumo atómico no afecta una fila", async () => {
    mocks.invitationUpdateMany.mockResolvedValueOnce({ count: 0 });

    await expect(activarCuenta(token, "Una frase segura de prueba 2026!"))
      .rejects.toMatchObject({ status: 400 });
    expect(mocks.adminUpdate).not.toHaveBeenCalled();
  });
});
