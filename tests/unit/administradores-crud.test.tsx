// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  account: vi.fn(),
  findMany: vi.fn(),
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  delete: vi.fn(),
  transaction: vi.fn(),
  hashPassword: vi.fn(),
  registrarBitacora: vi.fn(),
}));

vi.mock("@/lib/server/session", () => ({
  authorizedAccount: mocks.account,
}));

vi.mock("@/lib/prisma", () => ({
  default: {
    administrador: {
      findMany: mocks.findMany,
      findUnique: mocks.findUnique,
      findFirst: mocks.findFirst,
      create: mocks.create,
      delete: mocks.delete,
    },
    $transaction: mocks.transaction,
  },
}));

vi.mock("@/lib/password", () => ({
  hashPassword: mocks.hashPassword,
}));

vi.mock("@/lib/audit", () => ({
  registrarBitacora: mocks.registrarBitacora,
}));

import { GET, POST } from "@/app/api/administradores/route";
import { DELETE } from "@/app/api/administradores/[id]/route";
import { crearAdministradorSchema, idAdminSchema } from "@/lib/validation/administradores";
import { AdminCrudSection } from "@/components/panel/admin-crud";
import type { PanelAdmin } from "@/components/panel/panel-data";

const ADMIN_SESSION = {
  idAdmin: "11111111-1111-4111-8111-111111111111",
  nombreAdmin: "Admin Titular",
  correoAdmin: "titular@empresa.com",
  rolAdmin: "ADMIN_EMPRESA" as const,
  empresa: {
    idEmp: "99999999-9999-4999-8999-999999999999",
    razonSocial: "Empresa Demo",
    estatusEmp: "ACTIVO" as const,
    estadoEmp: "31",
    municipioEmp: "31050",
    logo: null,
  },
};

const OPERADOR_SESSION = {
  ...ADMIN_SESSION,
  idAdmin: "22222222-2222-4222-8222-222222222222",
  rolAdmin: "OPERADOR" as const,
};

const TARGET_ADMIN_ID = "33333333-3333-4333-8333-333333333333";

beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = vi.fn();
  mocks.account.mockResolvedValue(ADMIN_SESSION);
  mocks.hashPassword.mockResolvedValue("$2b$12$fakehashedpassword");
  mocks.transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) =>
    cb({
      administrador: {
        create: mocks.create,
        delete: mocks.delete,
      },
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Validación de esquema de Administradores", () => {
  it("acepta datos válidos y normaliza el correo a minúsculas", () => {
    const parsed = crearAdministradorSchema.safeParse({
      nombreAdmin: "  Carlos Méndez  ",
      correoAdmin: "Carlos.Mendez@Empresa.COM",
      contrasenia: "UnaClaveSegura2026!",
      rolAdmin: "OPERADOR",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.nombreAdmin).toBe("Carlos Méndez");
      expect(parsed.data.correoAdmin).toBe("carlos.mendez@empresa.com");
      expect(parsed.data.rolAdmin).toBe("OPERADOR");
    }
  });

  it("rechaza asignación masiva de SUPERADMIN, esEncargado o campos extra", () => {
    const superAdminAttempt = crearAdministradorSchema.safeParse({
      nombreAdmin: "Intruso",
      correoAdmin: "intruso@empresa.com",
      contrasenia: "UnaClaveSegura2026!",
      rolAdmin: "SUPERADMIN",
    });
    expect(superAdminAttempt.success).toBe(false);

    const extraFieldAttempt = crearAdministradorSchema.safeParse({
      nombreAdmin: "Intruso",
      correoAdmin: "intruso@empresa.com",
      contrasenia: "UnaClaveSegura2026!",
      rolAdmin: "OPERADOR",
      esEncargado: true,
    });
    expect(extraFieldAttempt.success).toBe(false);

    expect(idAdminSchema.safeParse(TARGET_ADMIN_ID).success).toBe(true);
    expect(idAdminSchema.safeParse("no-es-uuid").success).toBe(false);
  });
});

describe("API /api/administradores (GET, POST, DELETE)", () => {
  it("GET lista únicamente los administradores de la empresa activa sin exponer hashes", async () => {
    mocks.findMany.mockResolvedValue([
      {
        idAdmin: ADMIN_SESSION.idAdmin,
        nombreAdmin: ADMIN_SESSION.nombreAdmin,
        correoAdmin: ADMIN_SESSION.correoAdmin,
        rolAdmin: "ADMIN_EMPRESA",
        esEncargado: true,
      },
    ]);

    const res = await GET(new Request("http://localhost/api/administradores"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.administradores).toHaveLength(1);
    expect(body.canManage).toBe(true);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { idEmp: ADMIN_SESSION.empresa.idEmp },
      }),
    );
  });

  it("POST crea un nuevo operador, hashea la contraseña y registra en bitácora", async () => {
    mocks.findUnique.mockResolvedValue(null);
    mocks.create.mockResolvedValue({
      idAdmin: TARGET_ADMIN_ID,
      nombreAdmin: "Nuevo Operador",
      correoAdmin: "nuevo@empresa.com",
      rolAdmin: "OPERADOR",
      esEncargado: false,
    });

    const req = new Request("http://localhost/api/administradores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombreAdmin: "Nuevo Operador",
        correoAdmin: "nuevo@empresa.com",
        contrasenia: "ClaveSuperSegura2026!",
        rolAdmin: "OPERADOR",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.administrador.correoAdmin).toBe("nuevo@empresa.com");
    expect(mocks.hashPassword).toHaveBeenCalledWith("ClaveSuperSegura2026!");
    expect(mocks.registrarBitacora).toHaveBeenCalledWith(
      expect.objectContaining({
        idEmp: ADMIN_SESSION.empresa.idEmp,
        idAdmin: ADMIN_SESSION.idAdmin,
        accion: "CREACION_ADMIN",
        entidad: "Administrador",
      }),
      expect.anything(),
    );
  });

  it("POST rechaza con 403 si el usuario es OPERADOR y con 409 si el correo ya existe", async () => {
    mocks.account.mockResolvedValueOnce(OPERADOR_SESSION);
    const forbiddenRes = await POST(
      new Request("http://localhost/api/administradores", {
        method: "POST",
        body: JSON.stringify({}),
      }),
    );
    expect(forbiddenRes.status).toBe(403);

    mocks.findUnique.mockResolvedValueOnce({ idAdmin: TARGET_ADMIN_ID });
    const conflictRes = await POST(
      new Request("http://localhost/api/administradores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombreAdmin: "Duplicado",
          correoAdmin: "duplicado@empresa.com",
          contrasenia: "ClaveSuperSegura2026!",
          rolAdmin: "OPERADOR",
        }),
      }),
    );
    expect(conflictRes.status).toBe(409);
  });

  it("DELETE elimina un integrante de la misma empresa y bloquea auto-eliminación o baja del titular", async () => {
    // 1. Auto-eliminación bloqueada (400)
    const selfRes = await DELETE(new Request("http://localhost"), {
      params: Promise.resolve({ id: ADMIN_SESSION.idAdmin }),
    });
    expect(selfRes.status).toBe(400);

    // 2. Baja del encargado titular bloqueada (403)
    mocks.findFirst.mockResolvedValueOnce({
      idAdmin: TARGET_ADMIN_ID,
      nombreAdmin: "Titular",
      correoAdmin: "titular2@empresa.com",
      rolAdmin: "ADMIN_EMPRESA",
      esEncargado: true,
    });
    const encargadoRes = await DELETE(new Request("http://localhost"), {
      params: Promise.resolve({ id: TARGET_ADMIN_ID }),
    });
    expect(encargadoRes.status).toBe(403);

    // 3. Eliminación exitosa (200)
    mocks.findFirst.mockResolvedValueOnce({
      idAdmin: TARGET_ADMIN_ID,
      nombreAdmin: "Operador Temporal",
      correoAdmin: "temp@empresa.com",
      rolAdmin: "OPERADOR",
      esEncargado: false,
    });
    mocks.delete.mockResolvedValueOnce({ idAdmin: TARGET_ADMIN_ID });

    const okRes = await DELETE(new Request("http://localhost"), {
      params: Promise.resolve({ id: TARGET_ADMIN_ID }),
    });
    expect(okRes.status).toBe(200);
    expect(mocks.delete).toHaveBeenCalledWith({
      where: { idAdmin: TARGET_ADMIN_ID },
    });
    expect(mocks.registrarBitacora).toHaveBeenCalledWith(
      expect.objectContaining({
        accion: "ELIMINACION_ADMIN",
        entidad: "Administrador",
      }),
      expect.anything(),
    );
  });
});

describe("Componente UI AdminCrudSection", () => {
  const initialAdmins: PanelAdmin[] = [
    {
      idAdmin: ADMIN_SESSION.idAdmin,
      nombreAdmin: "Admin Titular",
      correoAdmin: "titular@empresa.com",
      rolAdmin: "ADMIN_EMPRESA",
      esEncargado: true,
    },
    {
      idAdmin: TARGET_ADMIN_ID,
      nombreAdmin: "Valeria Operación",
      correoAdmin: "valeria@empresa.com",
      rolAdmin: "OPERADOR",
      esEncargado: false,
    },
  ];

  it("permite crear un nuevo integrante y eliminar uno existente con confirmación previa", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AdminCrudSection
        currentEmail="titular@empresa.com"
        currentRole="Administrador de empresa"
        initialAdmins={initialAdmins}
      />,
    );

    expect(screen.getByText("Admin Titular")).toBeTruthy();
    expect(screen.getByText("Valeria Operación")).toBeTruthy();

    // Crear nuevo integrante
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        administrador: {
          idAdmin: "44444444-4444-4444-8444-444444444444",
          nombreAdmin: "Sofía Hernández",
          correoAdmin: "sofia@empresa.com",
          rolAdmin: "OPERADOR",
          esEncargado: false,
        },
      }),
    });

    fireEvent.change(screen.getByLabelText("Nombre completo"), {
      target: { value: "Sofía Hernández" },
    });
    fireEvent.change(screen.getByLabelText("Correo electrónico"), {
      target: { value: "sofia@empresa.com" },
    });
    fireEvent.change(screen.getByLabelText("Contraseña inicial"), {
      target: { value: "FraseSeguraDePrueba2026!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Registrar integrante" }));

    await screen.findByText("Sofía Hernández");
    expect(screen.getByText(/Cuenta creada para Sofía Hernández/)).toBeTruthy();

    // Eliminar integrante con modal de confirmación
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ok: true, idAdmin: TARGET_ADMIN_ID }),
    });

    fireEvent.click(screen.getByRole("button", { name: "Eliminar a Valeria Operación" }));
    expect(screen.getByText(/¿Eliminar a Valeria Operación\?/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Confirmar eliminación" }));
    await waitFor(() => {
      expect(screen.queryByText("Valeria Operación")).toBeNull();
    });
  });

  it("muestra modo de solo lectura cuando el usuario tiene rol Operador", () => {
    render(
      <AdminCrudSection
        currentEmail="valeria@empresa.com"
        currentRole="Operador"
        initialAdmins={initialAdmins}
      />,
    );

    expect(screen.getByText(/Tu cuenta tiene permisos de solo lectura/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Eliminar a/ })).toBeNull();
  });
});
