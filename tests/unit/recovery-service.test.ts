import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  adminFind: vi.fn(),
  adminUpdate: vi.fn(),
  recFindFirst: vi.fn(),
  recCount: vi.fn(),
  recUpdateMany: vi.fn(),
  recCreate: vi.fn(),
  recFind: vi.fn(),
  audit: vi.fn(),
  mail: vi.fn(),
  verify: vi.fn(),
  hash: vi.fn(),
}));

vi.mock("@/lib/prisma", () => {
  const recuperacionContrasenia = {
    findFirst: mocks.recFindFirst,
    count: mocks.recCount,
    updateMany: mocks.recUpdateMany,
    create: mocks.recCreate,
    findUnique: mocks.recFind,
  };
  const tx = { recuperacionContrasenia, administrador: { update: mocks.adminUpdate } };
  return {
    default: {
      administrador: { findUnique: mocks.adminFind },
      recuperacionContrasenia,
      $transaction: async (arg: unknown) =>
        Array.isArray(arg) ? Promise.all(arg) : (arg as (t: typeof tx) => Promise<unknown>)(tx),
    },
  };
});
vi.mock("@/lib/audit", () => ({ registrarBitacora: mocks.audit }));
vi.mock("@/lib/server/mailer", () => ({ enviarCorreo: mocks.mail }));
vi.mock("@/lib/password", () => ({ verifyPassword: mocks.verify, hashPassword: mocks.hash }));

import { restablecerContrasenia, solicitarRecuperacion, verificarCodigo } from "@/lib/server/recovery";
import { hashCodigo, hashToken } from "@/lib/server/recovery-crypto";
import { SOPORTE_CORREO } from "@/lib/site-info";

const admin = {
  idAdmin: "admin-a",
  idEmp: "emp-a",
  correoAdmin: "admin@empresa.mx",
  empresa: { estatusEmp: "ACTIVO" },
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.adminFind.mockResolvedValue(admin);
  mocks.recFindFirst.mockResolvedValue(null);
  mocks.recCount.mockResolvedValue(0);
  mocks.recUpdateMany.mockResolvedValue({ count: 1 });
  mocks.recCreate.mockResolvedValue({});
  mocks.mail.mockResolvedValue(undefined);
  mocks.verify.mockResolvedValue(false);
  mocks.hash.mockResolvedValue("nuevo-hash-bcrypt");
});

describe("solicitarRecuperacion", () => {
  it("emite un codigo, lo guarda solo como hash y lo envia por correo", async () => {
    const { idFlujo } = await solicitarRecuperacion({ correo: "admin@empresa.mx", permitidoPorIp: true });
    const codigo = String(mocks.mail.mock.calls[0][0].texto).match(/\b(\d{6})\b/)?.[1];
    expect(codigo).toMatch(/^\d{6}$/);
    const data = mocks.recCreate.mock.calls[0][0].data;
    expect(data).toMatchObject({ idAdmin: "admin-a", idFlujo });
    expect(data.codigoHash).toBe(hashCodigo(idFlujo, codigo!));
    expect(JSON.stringify(data)).not.toContain(codigo!);
    expect(data.expiraEn.getTime() - Date.now()).toBeGreaterThan(9 * 60_000);
    expect(mocks.mail.mock.calls[0][0].para).toBe("admin@empresa.mx");
  });

  it("invalida los codigos anteriores del administrador", async () => {
    await solicitarRecuperacion({ correo: "admin@empresa.mx", permitidoPorIp: true });
    expect(mocks.recUpdateMany).toHaveBeenCalledWith({
      where: { idAdmin: "admin-a", usadoEn: null },
      data: { usadoEn: expect.any(Date) },
    });
  });

  it("registra en bitacora sin codigo, token ni correo", async () => {
    await solicitarRecuperacion({ correo: "admin@empresa.mx", permitidoPorIp: true });
    expect(mocks.audit).toHaveBeenCalledTimes(1);
    const entrada = mocks.audit.mock.calls[0][0];
    expect(entrada).toMatchObject({ idEmp: "emp-a", idAdmin: "admin-a", accion: "SOLICITUD_RECUPERACION" });
    expect(JSON.stringify(entrada)).not.toMatch(/admin@empresa\.mx|\d{6}/);
  });

  it("no envia nada ni crea registros si el correo no existe", async () => {
    mocks.adminFind.mockResolvedValue(null);
    const { idFlujo } = await solicitarRecuperacion({ correo: "nadie@empresa.mx", permitidoPorIp: true });
    expect(idFlujo).toBeTruthy();
    expect(mocks.recCreate).not.toHaveBeenCalled();
    expect(mocks.mail).not.toHaveBeenCalled();
    expect(mocks.audit).not.toHaveBeenCalled();
  });

  it("no envia si la empresa no esta activa", async () => {
    mocks.adminFind.mockResolvedValue({ ...admin, empresa: { estatusEmp: "SUSPENDIDO" } });
    await solicitarRecuperacion({ correo: "admin@empresa.mx", permitidoPorIp: true });
    expect(mocks.mail).not.toHaveBeenCalled();
  });

  it("no consulta cuentas cuando la IP superó el limite", async () => {
    const { idFlujo } = await solicitarRecuperacion({ correo: "admin@empresa.mx", permitidoPorIp: false });
    expect(idFlujo).toBeTruthy();
    expect(mocks.adminFind).not.toHaveBeenCalled();
    expect(mocks.mail).not.toHaveBeenCalled();
  });

  it("respeta la espera de 60 segundos y conserva el flujo previo", async () => {
    mocks.recFindFirst.mockResolvedValue({ ultimoEnvio: new Date(Date.now() - 10_000) });
    const resultado = await solicitarRecuperacion({
      correo: "admin@empresa.mx",
      permitidoPorIp: true,
      idFlujoPrevio: "flujo-previo",
    });
    expect(resultado.idFlujo).toBe("flujo-previo");
    expect(mocks.recCreate).not.toHaveBeenCalled();
    expect(mocks.mail).not.toHaveBeenCalled();
  });

  it("limita a 3 solicitudes por hora por cuenta", async () => {
    mocks.recCount.mockResolvedValue(3);
    await solicitarRecuperacion({ correo: "admin@empresa.mx", permitidoPorIp: true });
    expect(mocks.recCreate).not.toHaveBeenCalled();
    expect(mocks.mail).not.toHaveBeenCalled();
  });

  it("responde igual aunque falle el envio del correo", async () => {
    mocks.mail.mockRejectedValue(new Error("smtp caido"));
    await expect(
      solicitarRecuperacion({ correo: "admin@empresa.mx", permitidoPorIp: true }),
    ).resolves.toEqual({ idFlujo: expect.any(String) });
  });
});

describe("verificarCodigo", () => {
  const flujo = "flujo-1";
  const registro = (extra: object = {}) => ({
    idRec: "rec-1",
    codigoHash: hashCodigo(flujo, "123456"),
    expiraEn: new Date(Date.now() + 5 * 60_000),
    usadoEn: null,
    tokenHash: null,
    intentos: 0,
    idAdmin: "admin-a",
    administrador: { idEmp: "emp-a" },
    ...extra,
  });

  it("falla sin tocar la base cuando el flujo no existe", async () => {
    mocks.recFind.mockResolvedValue(null);
    expect(await verificarCodigo(flujo, "123456")).toEqual({ ok: false, agotado: false });
    expect(mocks.recUpdateMany).not.toHaveBeenCalled();
  });

  it("cuenta el intento y rechaza un codigo incorrecto", async () => {
    mocks.recFind.mockResolvedValue(registro());
    expect(await verificarCodigo(flujo, "654321")).toEqual({ ok: false, agotado: false });
    expect(mocks.recUpdateMany).toHaveBeenCalledTimes(1);
    expect(mocks.recUpdateMany.mock.calls[0][0].data).toEqual({ intentos: { increment: 1 } });
    expect(mocks.audit).toHaveBeenCalledWith({ idEmp: "emp-a", idAdmin: "admin-a", accion: "RECUPERACION_CODIGO_INCORRECTO", entidad: "Administrador" });
  });

  it("marca como agotado al llegar al quinto intento fallido", async () => {
    mocks.recFind.mockResolvedValue(registro({ intentos: 4 }));
    expect(await verificarCodigo(flujo, "654321")).toEqual({ ok: false, agotado: true });
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ accion: "RECUPERACION_CODIGO_AGOTADO" }));
  });

  it("no evalua el codigo cuando ya no quedan intentos", async () => {
    mocks.recFind.mockResolvedValue(registro({ intentos: 5 }));
    mocks.recUpdateMany.mockResolvedValue({ count: 0 });
    expect(await verificarCodigo(flujo, "123456")).toEqual({ ok: false, agotado: true });
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ accion: "RECUPERACION_CODIGO_AGOTADO" }));
  });

  it("rechaza codigos vencidos, usados o ya canjeados", async () => {
    for (const extra of [
      { expiraEn: new Date(Date.now() - 1000) },
      { usadoEn: new Date() },
      { tokenHash: "ya-canjeado" },
    ]) {
      mocks.recFind.mockResolvedValue(registro(extra));
      expect(await verificarCodigo(flujo, "123456")).toEqual({ ok: false, agotado: false });
    }
    expect(mocks.recUpdateMany).not.toHaveBeenCalled();
    expect(mocks.audit).not.toHaveBeenCalled();
  });

  it("emite un token de un solo uso guardado solo como hash", async () => {
    mocks.recFind.mockResolvedValue(registro());
    const resultado = await verificarCodigo(flujo, "123456");
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const guardado = mocks.recUpdateMany.mock.calls[1][0];
    expect(guardado.where).toMatchObject({ tokenHash: null, usadoEn: null });
    expect(guardado.data.tokenHash).toBe(hashToken(resultado.token));
    expect(JSON.stringify(guardado.data)).not.toContain(resultado.token);
    expect(mocks.audit).not.toHaveBeenCalled();
  });

  it("no emite token si otro verificador canjeo el codigo primero", async () => {
    mocks.recFind.mockResolvedValue(registro());
    mocks.recUpdateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    expect(await verificarCodigo(flujo, "123456")).toEqual({ ok: false, agotado: false });
  });

  it("nunca guarda el codigo ni el flujo en la bitacora", async () => {
    mocks.recFind.mockResolvedValue(registro());
    await verificarCodigo(flujo, "654321");
    const guardado = JSON.stringify(mocks.audit.mock.calls);
    expect(guardado).not.toContain("654321");
    expect(guardado).not.toContain(flujo);
  });

  it("rechaza el codigo aunque falle la bitacora", async () => {
    mocks.recFind.mockResolvedValue(registro());
    mocks.audit.mockRejectedValueOnce(new Error("bitacora caida"));
    expect(await verificarCodigo(flujo, "654321")).toEqual({ ok: false, agotado: false });
  });

});

describe("restablecerContrasenia", () => {
  const registro = (extra: object = {}) => ({
    idRec: "rec-1",
    usadoEn: null,
    tokenExpiraEn: new Date(Date.now() + 5 * 60_000),
    administrador: {
      idAdmin: "admin-a",
      idEmp: "emp-a",
      nombreAdmin: "Ana Admin",
      correoAdmin: "admin@empresa.mx",
      contraseniaAdmin: "hash-actual",
      empresa: { estatusEmp: "ACTIVO" },
    },
    ...extra,
  });
  const NUEVA = "Una frase nueva de prueba 1!";

  it("rechaza tokens inexistentes, usados, vencidos o de empresas inactivas", async () => {
    const casos = [
      null,
      registro({ usadoEn: new Date() }),
      registro({ tokenExpiraEn: new Date(Date.now() - 1000) }),
      registro({ tokenExpiraEn: null }),
      registro({ administrador: { ...registro().administrador, empresa: { estatusEmp: "INACTIVO" } } }),
    ];
    for (const caso of casos) {
      mocks.recFind.mockResolvedValue(caso);
      expect(await restablecerContrasenia("token", NUEVA)).toEqual({ ok: false, motivo: "token" });
    }
    expect(mocks.adminUpdate).not.toHaveBeenCalled();
  });

  it("busca el registro por el hash del token, nunca por el token", async () => {
    mocks.recFind.mockResolvedValue(null);
    await restablecerContrasenia("token-secreto", NUEVA);
    expect(mocks.recFind.mock.calls[0][0].where).toEqual({ tokenHash: hashToken("token-secreto") });
  });

  it("rechaza una contraseña igual a la actual", async () => {
    mocks.recFind.mockResolvedValue(registro());
    mocks.verify.mockResolvedValue(true);
    expect(await restablecerContrasenia("token", NUEVA)).toEqual({ ok: false, motivo: "igual" });
    expect(mocks.adminUpdate).not.toHaveBeenCalled();
  });

  it("rechaza una contraseña igual al nombre o al correo", async () => {
    mocks.recFind.mockResolvedValue(registro());
    expect(await restablecerContrasenia("token", "  ANA ADMIN ")).toEqual({ ok: false, motivo: "datos" });
    expect(await restablecerContrasenia("token", "admin@empresa.mx")).toEqual({ ok: false, motivo: "datos" });
    expect(mocks.adminUpdate).not.toHaveBeenCalled();
  });

  it("cambia la contraseña, desbloquea, invalida sesiones y audita en una transaccion", async () => {
    mocks.recFind.mockResolvedValue(registro());
    expect(await restablecerContrasenia("token", NUEVA)).toEqual({ ok: true });
    expect(mocks.hash).toHaveBeenCalledWith(NUEVA);
    expect(mocks.adminUpdate).toHaveBeenCalledWith({
      where: { idAdmin: "admin-a" },
      data: {
        contraseniaAdmin: "nuevo-hash-bcrypt",
        intentosFallidos: 0,
        bloqueadoHasta: null,
        credencialesActualizadasEn: expect.any(Date),
      },
    });
    expect(mocks.recUpdateMany).toHaveBeenCalledWith({
      where: { idRec: "rec-1", usadoEn: null },
      data: { usadoEn: expect.any(Date) },
    });
    const [entrada, cliente] = mocks.audit.mock.calls[0];
    expect(entrada).toMatchObject({ idEmp: "emp-a", idAdmin: "admin-a", accion: "CONTRASENIA_RESTABLECIDA" });
    expect(JSON.stringify(entrada)).not.toContain(NUEVA);
    expect(cliente).toBeDefined();
  });

  it("avisa por correo sin incluir contraseñas ni codigos", async () => {
    mocks.recFind.mockResolvedValue(registro());
    await restablecerContrasenia("token", NUEVA);
    const correo = mocks.mail.mock.calls[0][0];
    expect(correo.para).toBe("admin@empresa.mx");
    expect(correo.texto).toContain(SOPORTE_CORREO);
    expect(JSON.stringify(correo)).not.toContain(NUEVA);
  });

  it("conserva el cambio si falla el correo de aviso", async () => {
    mocks.recFind.mockResolvedValue(registro());
    mocks.mail.mockRejectedValue(new Error("smtp caido"));
    expect(await restablecerContrasenia("token", NUEVA)).toEqual({ ok: true });
    expect(mocks.adminUpdate).toHaveBeenCalled();
  });

  it("no cambia nada si otro proceso ya uso el token", async () => {
    mocks.recFind.mockResolvedValue(registro());
    mocks.recUpdateMany.mockResolvedValue({ count: 0 });
    expect(await restablecerContrasenia("token", NUEVA)).toEqual({ ok: false, motivo: "token" });
    expect(mocks.adminUpdate).not.toHaveBeenCalled();
    expect(mocks.audit).not.toHaveBeenCalled();
    expect(mocks.mail).not.toHaveBeenCalled();
  });
});
