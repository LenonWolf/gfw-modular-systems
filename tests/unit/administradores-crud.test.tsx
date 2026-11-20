// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AppError } from "@/lib/errors";

const mocks = vi.hoisted(() => ({
  account: vi.fn(),
  findMany: vi.fn(),
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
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
      update: mocks.update,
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

import {
  GET,
  MAX_OPERACIONES_ADMIN_POR_HORA,
  POST,
  limpiarMemoriaRateLimitAdmin,
} from "@/app/api/administradores/route";
import { DELETE, PATCH } from "@/app/api/administradores/[id]/route";
import { crearAdministradorSchema, idAdminSchema } from "@/lib/validation/administradores";
import { passwordSchema } from "@/lib/contracts/onboarding";
import { AdminCrudSection, generarContraseniaSegura } from "@/components/panel/admin-crud";
import { ToastViewport, dismissToast } from "@/components/ui/toast";
import type { PanelAdmin } from "@/components/panel/panel-data";

const ORIGIN = "http://localhost:3000";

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

function jsonPostRequest(body: unknown, headers: Record<string, string> = {}) {
  return new Request(`${ORIGIN}/api/administradores`, {
    method: "POST",
    headers: {
      origin: ORIGIN,
      "Content-Type": "application/json",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function deleteRequest(id: string, headers: Record<string, string> = {}) {
  return new Request(`${ORIGIN}/api/administradores/${id}`, {
    method: "DELETE",
    headers: {
      origin: ORIGIN,
      ...headers,
    },
  });
}

function patchRequest(
  id: string,
  body: unknown = { accion: "desbloquear" },
  headers: Record<string, string> = {},
) {
  return new Request(`${ORIGIN}/api/administradores/${id}`, {
    method: "PATCH",
    headers: {
      origin: ORIGIN,
      "Content-Type": "application/json",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXTAUTH_URL", ORIGIN);
  limpiarMemoriaRateLimitAdmin();
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = vi.fn();
  mocks.account.mockResolvedValue(ADMIN_SESSION);
  mocks.hashPassword.mockResolvedValue("$2b$12$fakehashedpassword");
  mocks.transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) =>
    cb({
      administrador: {
        create: mocks.create,
        update: mocks.update,
        delete: mocks.delete,
      },
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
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

  it("rechaza asignación masiva de SUPERADMIN, esEncargado, idEmp o campos extra", () => {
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
      idEmp: "00000000-0000-4000-8000-000000000000",
    });
    expect(extraFieldAttempt.success).toBe(false);

    expect(idAdminSchema.safeParse(TARGET_ADMIN_ID).success).toBe(true);
    expect(idAdminSchema.safeParse("no-es-uuid").success).toBe(false);
  });
});

describe("API /api/administradores (GET, POST, DELETE)", () => {
  it("GET lista únicamente ADMIN_EMPRESA y OPERADOR de la empresa activa sin exponer hashes ni SUPERADMIN", async () => {
    mocks.findMany.mockResolvedValue([
      {
        idAdmin: ADMIN_SESSION.idAdmin,
        nombreAdmin: ADMIN_SESSION.nombreAdmin,
        correoAdmin: ADMIN_SESSION.correoAdmin,
        rolAdmin: "ADMIN_EMPRESA",
        esEncargado: true,
      },
    ]);

    const res = await GET(new Request(`${ORIGIN}/api/administradores`));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");
    const body = await res.json();
    expect(body.administradores).toHaveLength(1);
    expect(body.canManage).toBe(true);
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          idEmp: ADMIN_SESSION.empresa.idEmp,
          rolAdmin: { in: ["ADMIN_EMPRESA", "OPERADOR"] },
        },
      }),
    );
  });

  it("POST crea un nuevo operador, hashea la contraseña y registra en bitácora sin guardar secretos", async () => {
    const plainPassword = "ClaveSuperSegura2026!";
    mocks.findUnique.mockResolvedValue(null);
    mocks.create.mockResolvedValue({
      idAdmin: TARGET_ADMIN_ID,
      nombreAdmin: "Nuevo Operador",
      correoAdmin: "nuevo@empresa.com",
      rolAdmin: "OPERADOR",
      esEncargado: false,
    });

    const req = jsonPostRequest({
      nombreAdmin: "Nuevo Operador",
      correoAdmin: "nuevo@empresa.com",
      contrasenia: plainPassword,
      rolAdmin: "OPERADOR",
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");
    const body = await res.json();
    expect(body.administrador.correoAdmin).toBe("nuevo@empresa.com");
    expect(mocks.hashPassword).toHaveBeenCalledWith(plainPassword);
    expect(mocks.registrarBitacora).toHaveBeenCalledWith(
      expect.objectContaining({
        idEmp: ADMIN_SESSION.empresa.idEmp,
        idAdmin: ADMIN_SESSION.idAdmin,
        accion: "CREACION_ADMIN",
        entidad: "Administrador",
      }),
      expect.anything(),
    );

    const auditPayload = JSON.stringify(mocks.registrarBitacora.mock.calls[0]?.[0]);
    expect(auditPayload).not.toContain(plainPassword);
    expect(auditPayload).not.toContain("$2b$12$fakehashedpassword");
  });

  it("POST rechaza con 403 si el usuario es OPERADOR y con 409 si el correo ya existe", async () => {
    mocks.account.mockResolvedValueOnce(OPERADOR_SESSION);
    const forbiddenRes = await POST(jsonPostRequest({}));
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");

    mocks.findUnique.mockResolvedValueOnce({ idAdmin: TARGET_ADMIN_ID });
    const conflictRes = await POST(
      jsonPostRequest({
        nombreAdmin: "Duplicado",
        correoAdmin: "duplicado@empresa.com",
        contrasenia: "ClaveSuperSegura2026!",
        rolAdmin: "OPERADOR",
      }),
    );
    expect(conflictRes.status).toBe(409);
  });

  it("DELETE elimina un integrante de la misma empresa y bloquea auto-eliminación, baja del titular o de un SUPERADMIN", async () => {
    // 1. Auto-eliminación bloqueada (400)
    const selfRes = await DELETE(deleteRequest(ADMIN_SESSION.idAdmin), {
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
    const encargadoRes = await DELETE(deleteRequest(TARGET_ADMIN_ID), {
      params: Promise.resolve({ id: TARGET_ADMIN_ID }),
    });
    expect(encargadoRes.status).toBe(403);

    // 3. Intento de eliminar una cuenta SUPERADMIN bloqueado (403)
    mocks.findFirst.mockResolvedValueOnce({
      idAdmin: TARGET_ADMIN_ID,
      nombreAdmin: "Super Admin",
      correoAdmin: "root@sistema.com",
      rolAdmin: "SUPERADMIN",
      esEncargado: false,
    });
    const superAdminRes = await DELETE(deleteRequest(TARGET_ADMIN_ID), {
      params: Promise.resolve({ id: TARGET_ADMIN_ID }),
    });
    expect(superAdminRes.status).toBe(403);

    // 4. Intento IDOR de eliminar un UUID de otra empresa (findFirst con idEmp devuelve null -> 404)
    mocks.findFirst.mockResolvedValueOnce(null);
    const idorRes = await DELETE(deleteRequest(TARGET_ADMIN_ID), {
      params: Promise.resolve({ id: TARGET_ADMIN_ID }),
    });
    expect(idorRes.status).toBe(404);
    expect(mocks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { idAdmin: TARGET_ADMIN_ID, idEmp: ADMIN_SESSION.empresa.idEmp },
      }),
    );

    // 5. Eliminación exitosa (200)
    mocks.findFirst.mockResolvedValueOnce({
      idAdmin: TARGET_ADMIN_ID,
      nombreAdmin: "Operador Temporal",
      correoAdmin: "temp@empresa.com",
      rolAdmin: "OPERADOR",
      esEncargado: false,
    });
    mocks.delete.mockResolvedValueOnce({ idAdmin: TARGET_ADMIN_ID });

    const okRes = await DELETE(deleteRequest(TARGET_ADMIN_ID), {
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

  it("bloquea inmediatamente peticiones de un administrador recién eliminado (revocación de sesión) sin cachear", async () => {
    mocks.account.mockRejectedValueOnce(new AppError(403, "Acceso no disponible"));
    const revokedGet = await GET(new Request(`${ORIGIN}/api/administradores`));
    expect(revokedGet.status).toBe(403);
    expect(revokedGet.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");

    mocks.account.mockResolvedValueOnce(null);
    const unauthPost = await POST(jsonPostRequest({}));
    expect(unauthPost.status).toBe(401);
    expect(unauthPost.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");
  });

  it("valida Origin (403), Content-Type estricto (415) y límite de tamaño de payload (413)", async () => {
    // Origin inválido -> 403
    const badOriginRes = await POST(
      jsonPostRequest({}, { origin: "https://sitio-malicioso.example" }),
    );
    expect(badOriginRes.status).toBe(403);

    const badOriginDelete = await DELETE(
      deleteRequest(TARGET_ADMIN_ID, { origin: "https://sitio-malicioso.example" }),
      { params: Promise.resolve({ id: TARGET_ADMIN_ID }) },
    );
    expect(badOriginDelete.status).toBe(403);

    // Content-Type inválido -> 415
    const badContentTypeRes = await POST(
      jsonPostRequest("nombreAdmin=test", { "Content-Type": "text/plain" }),
    );
    expect(badContentTypeRes.status).toBe(415);

    // Payload mayor a 4 KB -> 413
    const hugeBody = JSON.stringify({
      nombreAdmin: "A".repeat(5000),
    });
    const tooLargeRes = await POST(jsonPostRequest(hugeBody));
    expect(tooLargeRes.status).toBe(413);
  });

  it("aplica rate limiting (429) cuando se excede el umbral de operaciones por ventana horaria", async () => {
    for (let i = 0; i < MAX_OPERACIONES_ADMIN_POR_HORA; i++) {
      const res = await POST(jsonPostRequest("json-invalido"));
      expect(res.status).toBe(400);
    }

    const rateLimitedRes = await POST(jsonPostRequest({}));
    expect(rateLimitedRes.status).toBe(429);
    const body = await rateLimitedRes.json();
    expect(body.error).toMatch(/Demasiadas solicitudes/i);
  });

  it("PATCH desbloquea manualmente una cuenta bloqueada y aplica defensas de Origin, Content-Type, 4KB, RBAC, IDOR y bitácora", async () => {
    // 1. Origin inválido -> 403
    const badOrigin = await PATCH(
      patchRequest(TARGET_ADMIN_ID, { accion: "desbloquear" }, { origin: "https://evil.example" }),
      { params: Promise.resolve({ id: TARGET_ADMIN_ID }) },
    );
    expect(badOrigin.status).toBe(403);
    expect(badOrigin.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");

    // 2. Content-Type inválido -> 415
    const badType = await PATCH(
      patchRequest(TARGET_ADMIN_ID, "accion=desbloquear", { "Content-Type": "text/plain" }),
      { params: Promise.resolve({ id: TARGET_ADMIN_ID }) },
    );
    expect(badType.status).toBe(415);

    // 3. Payload > 4 KB -> 413
    const huge = await PATCH(
      patchRequest(TARGET_ADMIN_ID, JSON.stringify({ accion: "A".repeat(5000) })),
      { params: Promise.resolve({ id: TARGET_ADMIN_ID }) },
    );
    expect(huge.status).toBe(413);

    // 4. Operador sin permisos -> 403
    mocks.account.mockResolvedValueOnce(OPERADOR_SESSION);
    const opForbidden = await PATCH(patchRequest(TARGET_ADMIN_ID), {
      params: Promise.resolve({ id: TARGET_ADMIN_ID }),
    });
    expect(opForbidden.status).toBe(403);

    // 5. Auto-desbloqueo bloqueado -> 400
    const selfPatch = await PATCH(patchRequest(ADMIN_SESSION.idAdmin), {
      params: Promise.resolve({ id: ADMIN_SESSION.idAdmin }),
    });
    expect(selfPatch.status).toBe(400);

    // 6. Modificación sobre SUPERADMIN o esEncargado bloqueada -> 403
    mocks.findFirst.mockResolvedValueOnce({
      idAdmin: TARGET_ADMIN_ID,
      nombreAdmin: "Root",
      correoAdmin: "root@empresa.com",
      rolAdmin: "SUPERADMIN",
      esEncargado: false,
    });
    const superPatch = await PATCH(patchRequest(TARGET_ADMIN_ID), {
      params: Promise.resolve({ id: TARGET_ADMIN_ID }),
    });
    expect(superPatch.status).toBe(403);

    mocks.findFirst.mockResolvedValueOnce({
      idAdmin: TARGET_ADMIN_ID,
      nombreAdmin: "Titular",
      correoAdmin: "titular@empresa.com",
      rolAdmin: "ADMIN_EMPRESA",
      esEncargado: true,
    });
    const encargadoPatch = await PATCH(patchRequest(TARGET_ADMIN_ID), {
      params: Promise.resolve({ id: TARGET_ADMIN_ID }),
    });
    expect(encargadoPatch.status).toBe(403);

    // 7. IDOR: cuenta de otra empresa -> 404
    mocks.findFirst.mockResolvedValueOnce(null);
    const idorPatch = await PATCH(patchRequest(TARGET_ADMIN_ID), {
      params: Promise.resolve({ id: TARGET_ADMIN_ID }),
    });
    expect(idorPatch.status).toBe(404);

    // 8. Desbloqueo exitoso -> 200, limpia intentosFallidos y bloqueadoHasta y registra DESBLOQUEO_ADMIN
    mocks.findFirst.mockResolvedValueOnce({
      idAdmin: TARGET_ADMIN_ID,
      nombreAdmin: "Valeria Bloqueada",
      correoAdmin: "valeria@empresa.com",
      rolAdmin: "OPERADOR",
      esEncargado: false,
      intentosFallidos: 5,
      bloqueadoHasta: new Date(Date.now() + 600_000),
    });
    mocks.update.mockResolvedValueOnce({
      idAdmin: TARGET_ADMIN_ID,
      nombreAdmin: "Valeria Bloqueada",
      correoAdmin: "valeria@empresa.com",
      rolAdmin: "OPERADOR",
      esEncargado: false,
      intentosFallidos: 0,
      bloqueadoHasta: null,
    });

    const okPatch = await PATCH(patchRequest(TARGET_ADMIN_ID), {
      params: Promise.resolve({ id: TARGET_ADMIN_ID }),
    });
    expect(okPatch.status).toBe(200);
    expect(okPatch.headers.get("Cache-Control")).toBe("private, no-store, max-age=0");
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { idAdmin: TARGET_ADMIN_ID },
        data: { intentosFallidos: 0, bloqueadoHasta: null },
      }),
    );
    expect(mocks.registrarBitacora).toHaveBeenCalledWith(
      expect.objectContaining({
        idEmp: ADMIN_SESSION.empresa.idEmp,
        idAdmin: ADMIN_SESSION.idAdmin,
        accion: "DESBLOQUEO_ADMIN",
        entidad: "Administrador",
      }),
      expect.anything(),
    );
  });

  it("PATCH permite cambiar el rol entre OPERADOR y ADMIN_EMPRESA, rechaza escalada a SUPERADMIN y registra CAMBIO_ROL_ADMIN", async () => {
    // 1. Intento de escalar rol a SUPERADMIN -> rechazado por Zod (400)
    const escalateRes = await PATCH(
      patchRequest(TARGET_ADMIN_ID, { accion: "cambiar_rol", rolAdmin: "SUPERADMIN" }),
      { params: Promise.resolve({ id: TARGET_ADMIN_ID }) },
    );
    expect(escalateRes.status).toBe(400);

    // 2. Cambio válido de OPERADOR a ADMIN_EMPRESA -> 200 y bitácora CAMBIO_ROL_ADMIN
    mocks.findFirst.mockResolvedValueOnce({
      idAdmin: TARGET_ADMIN_ID,
      nombreAdmin: "Valeria Operación",
      correoAdmin: "valeria@empresa.com",
      rolAdmin: "OPERADOR",
      esEncargado: false,
      intentosFallidos: 0,
      bloqueadoHasta: null,
    });
    mocks.update.mockResolvedValueOnce({
      idAdmin: TARGET_ADMIN_ID,
      nombreAdmin: "Valeria Operación",
      correoAdmin: "valeria@empresa.com",
      rolAdmin: "ADMIN_EMPRESA",
      esEncargado: false,
      intentosFallidos: 0,
      bloqueadoHasta: null,
    });

    const okRoleRes = await PATCH(
      patchRequest(TARGET_ADMIN_ID, { accion: "cambiar_rol", rolAdmin: "ADMIN_EMPRESA" }),
      { params: Promise.resolve({ id: TARGET_ADMIN_ID }) },
    );
    expect(okRoleRes.status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { idAdmin: TARGET_ADMIN_ID },
        data: { rolAdmin: "ADMIN_EMPRESA" },
      }),
    );
    expect(mocks.registrarBitacora).toHaveBeenCalledWith(
      expect.objectContaining({
        idEmp: ADMIN_SESSION.empresa.idEmp,
        idAdmin: ADMIN_SESSION.idAdmin,
        accion: "CAMBIO_ROL_ADMIN",
        entidad: "Administrador",
        detalle: {
          idAdminModificado: TARGET_ADMIN_ID,
          rolAnterior: "OPERADOR",
          rolNuevo: "ADMIN_EMPRESA",
        },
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
        canManageInitial={true}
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
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/administradores",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
        }),
      }),
    );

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
        canManageInitial={false}
        initialAdmins={initialAdmins}
      />,
    );

    expect(screen.getByText(/Tu cuenta tiene permisos de solo lectura/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Eliminar a/ })).toBeNull();
  });

  it("permite mostrar/ocultar la contraseña inicial, generar una contraseña segura válida y copiarla al portapapeles con toast", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    dismissToast();

    render(
      <>
        <AdminCrudSection
          currentEmail="titular@empresa.com"
          currentRole="Administrador de empresa"
          canManageInitial={true}
          initialAdmins={initialAdmins}
        />
        <ToastViewport />
      </>,
    );

    const passwordInput = screen.getByLabelText("Contraseña inicial") as HTMLInputElement;
    expect(passwordInput.type).toBe("password");

    // Botón Mostrar / Ocultar
    const toggleBtn = screen.getByRole("button", { name: "Mostrar contraseña inicial" });
    fireEvent.click(toggleBtn);
    expect(passwordInput.type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "Ocultar contraseña inicial" }));
    expect(passwordInput.type).toBe("password");

    // Generar contraseña segura y verificar contra passwordSchema
    fireEvent.change(screen.getByLabelText("Nombre completo"), {
      target: { value: "Roberto Gómez" },
    });
    fireEvent.change(screen.getByLabelText("Correo electrónico"), {
      target: { value: "roberto@empresa.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Generar contraseña segura" }));

    expect(passwordInput.value.length).toBeGreaterThanOrEqual(15);
    expect(passwordInput.type).toBe("text");
    expect(passwordSchema.safeParse(passwordInput.value).success).toBe(true);
    expect(
      crearAdministradorSchema.safeParse({
        nombreAdmin: "Roberto Gómez",
        correoAdmin: "roberto@empresa.com",
        contrasenia: passwordInput.value,
        rolAdmin: "OPERADOR",
      }).success,
    ).toBe(true);

    // Verifica que 20 ejecuciones consecutivas del generador cumplan siempre passwordSchema
    for (let i = 0; i < 20; i++) {
      const sample = generarContraseniaSegura(["Roberto Gómez", "roberto@empresa.com"]);
      expect(passwordSchema.safeParse(sample).success).toBe(true);
    }

    // Copiar contraseña al portapapeles y mostrar toast
    fireEvent.click(screen.getByRole("button", { name: "Copiar contraseña inicial" }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(passwordInput.value);
    });
    await screen.findByText("Contraseña copiada");
    dismissToast();
  });

  it("muestra la insignia 'Bloqueado temporalmente' y permite desbloquear manualmente la cuenta con notificación toast", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        administrador: {
          idAdmin: TARGET_ADMIN_ID,
          nombreAdmin: "Valeria Operación",
          correoAdmin: "valeria@empresa.com",
          rolAdmin: "OPERADOR",
          esEncargado: false,
          intentosFallidos: 0,
          bloqueadoHasta: null,
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    dismissToast();

    const futureDate = new Date(Date.now() + 10 * 60_000).toISOString();

    render(
      <>
        <AdminCrudSection
          currentEmail="titular@empresa.com"
          currentRole="Administrador de empresa"
          canManageInitial={true}
          initialAdmins={[
            initialAdmins[0]!,
            {
              ...initialAdmins[1]!,
              intentosFallidos: 5,
              bloqueadoHasta: futureDate,
            },
          ]}
        />
        <ToastViewport />
      </>,
    );

    expect(screen.getByText("Bloqueado temporalmente")).toBeTruthy();
    const unlockBtn = screen.getByRole("button", { name: "Desbloquear a Valeria Operación" });
    fireEvent.click(unlockBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/administradores/${TARGET_ADMIN_ID}`,
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ accion: "desbloquear" }),
        }),
      );
    });

    await waitFor(() => {
      expect(screen.queryByText("Bloqueado temporalmente")).toBeNull();
    });
    await screen.findByText("Cuenta desbloqueada");
    dismissToast();
  });

  it("permite cambiar el rol en vivo de un integrante en la UI y muestra el toast 'Rol actualizado'", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        administrador: {
          idAdmin: TARGET_ADMIN_ID,
          nombreAdmin: "Valeria Operación",
          correoAdmin: "valeria@empresa.com",
          rolAdmin: "ADMIN_EMPRESA",
          esEncargado: false,
          intentosFallidos: 0,
          bloqueadoHasta: null,
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    dismissToast();

    render(
      <>
        <AdminCrudSection
          currentEmail="titular@empresa.com"
          currentRole="Administrador de empresa"
          canManageInitial={true}
          initialAdmins={initialAdmins}
        />
        <ToastViewport />
      </>,
    );

    // El titular no tiene selector de cambio de rol; Valeria sí
    expect(screen.queryByLabelText("Cambiar rol de Admin Titular")).toBeNull();
    const roleSelect = screen.getByLabelText("Cambiar rol de Valeria Operación") as HTMLSelectElement;
    expect(roleSelect.value).toBe("OPERADOR");

    fireEvent.change(roleSelect, { target: { value: "ADMIN_EMPRESA" } });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/administradores/${TARGET_ADMIN_ID}`,
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ accion: "cambiar_rol", rolAdmin: "ADMIN_EMPRESA" }),
        }),
      );
    });

    await waitFor(() => {
      expect(roleSelect.value).toBe("ADMIN_EMPRESA");
    });
    await screen.findByText("Rol actualizado");
    dismissToast();
  });

  it("muestra skeleton loaders mientras carga, actualiza el contador de resultados y permite limpiar filtros", async () => {
    let resolveFetch: (value: unknown) => void = () => {};
    const fetchMock = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AdminCrudSection
        currentEmail="titular@empresa.com"
        currentRole="Administrador de empresa"
        canManageInitial={true}
      />,
    );

    // 1. Muestra skeleton loader durante la carga inicial
    expect(screen.getByTestId("admins-skeleton")).toBeTruthy();

    resolveFetch({
      ok: true,
      json: async () => ({
        administradores: initialAdmins,
        currentAdminId: ADMIN_SESSION.idAdmin,
        canManage: true,
      }),
    });

    // 2. Al terminar de cargar desaparece el skeleton y muestra el contador total
    await screen.findByText("Mostrando 2 de 2 integrantes");
    expect(screen.queryByTestId("admins-skeleton")).toBeNull();

    const clearBtn = screen.getByRole("button", { name: "Limpiar filtros" }) as HTMLButtonElement;
    expect(clearBtn.disabled).toBe(true);

    // 3. Filtrar por rol OPERADOR -> Mostrando 1 de 2 integrantes
    fireEvent.change(screen.getByLabelText("Filtrar por rol"), {
      target: { value: "OPERADOR" },
    });
    expect(screen.getByText("Mostrando 1 de 2 integrantes")).toBeTruthy();
    expect(clearBtn.disabled).toBe(false);

    // 4. Búsqueda sin coincidencias -> muestra botón de restablecer en estado vacío
    fireEvent.change(screen.getByLabelText("Buscar integrante"), {
      target: { value: "inexistente-xyz" },
    });
    expect(screen.getByText("Mostrando 0 de 2 integrantes")).toBeTruthy();
    expect(
      screen.getByText("No se encontraron cuentas con esos criterios de búsqueda."),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Restablecer búsqueda y filtros" }));
    expect(screen.getByText("Mostrando 2 de 2 integrantes")).toBeTruthy();
    expect(clearBtn.disabled).toBe(true);
  });

  it("mueve el foco al botón 'Cancelar' al abrir el modal de baja y devuelve el foco al cancelar o confirmar", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ok: true, idAdmin: TARGET_ADMIN_ID }),
    });
    vi.stubGlobal("fetch", fetchMock);
    dismissToast();

    render(
      <AdminCrudSection
        currentEmail="titular@empresa.com"
        currentRole="Administrador de empresa"
        canManageInitial={true}
        initialAdmins={initialAdmins}
      />,
    );

    const deleteBtn = screen.getByRole("button", { name: "Eliminar a Valeria Operación" });
    deleteBtn.focus();
    expect(document.activeElement).toBe(deleteBtn);

    // 1. Al abrir el modal, el foco va automáticamente al botón seguro "Cancelar"
    fireEvent.click(deleteBtn);
    const cancelBtn = await screen.findByRole("button", { name: "Cancelar" });
    await waitFor(() => {
      expect(document.activeElement).toBe(cancelBtn);
    });

    // 2. Al cancelar, el foco regresa al botón "Eliminar a Valeria Operación" que lo abrió
    fireEvent.click(cancelBtn);
    expect(document.activeElement).toBe(deleteBtn);

    // 3. Al volver a abrir y confirmar la eliminación, el foco pasa al encabezado de la lista
    fireEvent.click(deleteBtn);
    fireEvent.click(screen.getByRole("button", { name: "Confirmar eliminación" }));
    const heading = screen.getByRole("heading", { name: "Administradores y operadores" });
    await waitFor(() => {
      expect(document.activeElement).toBe(heading);
    });
    dismissToast();
  });
});
