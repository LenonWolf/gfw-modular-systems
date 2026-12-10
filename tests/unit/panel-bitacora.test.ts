import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ default: { bitacora: { findMany: mocks.findMany } } }));

import { paginaBitacora } from "@/lib/server/panel-bitacora";
import { codificarCursor, decodificarCursor } from "@/lib/validation/panel";

const eventosDelPanel = async (idEmp: string) => (await paginaBitacora(idEmp)).items;

beforeEach(() => { vi.resetAllMocks(); });

it("consulta solo la bitácora de la empresa indicada, de la más reciente a la más antigua", async () => {
  mocks.findMany.mockResolvedValue([]);
  await eventosDelPanel("empresa-sesion");
  const args = mocks.findMany.mock.calls[0][0];
  expect(args.where).toEqual({ idEmp: "empresa-sesion" });
  expect(args.orderBy).toEqual([{ fechaBit: "desc" }, { idBit: "asc" }]);
  expect(args.take).toBe(21);
});

it("traduce las acciones y agrega el nombre del recurso", async () => {
  mocks.findMany.mockResolvedValue([
    { idBit: "b1", accionBit: "MAPA_CREADO", fechaBit: new Date("2026-11-16T10:00:00Z"), historialBit: JSON.stringify({ idMapa: "m1", nombre: "Planta baja" }), administrador: { nombreAdmin: "Regina" } },
    { idBit: "b2", accionBit: "LOGIN_OK", fechaBit: new Date("2026-11-16T09:00:00Z"), historialBit: null, administrador: { nombreAdmin: "Regina" } },
  ]);
  const eventos = await eventosDelPanel("empresa-sesion");
  expect(eventos[0]).toEqual({ id: "b1", actor: "Regina", action: "Creación", entity: "Mapa: Planta baja", timestamp: "2026-11-16T10:00:00.000Z" });
  expect(eventos[1]).toMatchObject({ action: "Acceso", entity: "Inicio de sesión" });
});

it("traduce el borrado de mapas como eliminación", async () => {
  mocks.findMany.mockResolvedValue([
    { idBit: "b3", accionBit: "MAPA_ELIMINADO", fechaBit: new Date("2026-11-16T11:00:00Z"), historialBit: JSON.stringify({ idMapa: "m1", nombre: "Planta baja" }), administrador: { nombreAdmin: "Regina" } },
    { idBit: "b4", accionBit: "MAPA_ELIMINACION_FALLIDA", fechaBit: new Date("2026-11-16T10:30:00Z"), historialBit: JSON.stringify({ idMapa: "m2", status: 404 }), administrador: { nombreAdmin: "Regina" } },
  ]);
  const eventos = await eventosDelPanel("empresa-sesion");
  expect(eventos.map(({ action, entity }) => ({ action, entity }))).toEqual([
    { action: "Eliminación", entity: "Mapa: Planta baja" },
    { action: "Seguridad", entity: "Intento fallido de eliminar mapa" },
  ]);
});

it("traduce los eventos de revalidación de sesión", async () => {
  const acciones = [
    "REVALIDACION_OK",
    "REVALIDACION_FALLIDA",
    "REVALIDACION_BLOQUEO",
  ];
  mocks.findMany.mockResolvedValue(acciones.map((accionBit, index) => ({
    idBit: `b${index}`,
    accionBit,
    fechaBit: new Date("2026-11-16T08:00:00Z"),
    historialBit: null,
    administrador: { nombreAdmin: "Regina" },
  })));

  const eventos = await eventosDelPanel("empresa-sesion");

  expect(eventos.map(({ action, entity }) => ({ action, entity }))).toEqual([
    { action: "Acceso", entity: "Revalidación de sesión" },
    { action: "Acceso", entity: "Intento de revalidación fallido" },
    { action: "Seguridad", entity: "Cuenta bloqueada al revalidar sesión" },
  ]);
});

it("traduce las acciones de invitaciones y activación", async () => {
  const acciones = [
    "INVITACION_ENVIADA",
    "INVITACION_REENVIADA",
    "CUENTA_ACTIVADA",
  ];
  mocks.findMany.mockResolvedValue(acciones.map((accionBit, index) => ({
    idBit: `inv${index}`,
    accionBit,
    fechaBit: new Date("2026-11-16T08:00:00Z"),
    historialBit: null,
    administrador: { nombreAdmin: "Regina" },
  })));

  const eventos = await eventosDelPanel("empresa-sesion");

  expect(eventos.map(({ action, entity }) => ({ action, entity }))).toEqual([
    { action: "Creación", entity: "Invitación de administrador enviada" },
    { action: "Actualización", entity: "Invitación de administrador reenviada" },
    { action: "Acceso", entity: "Cuenta activada" },
  ]);
});

it("no truena con acciones desconocidas o detalle inválido y no expone el detalle completo", async () => {
  mocks.findMany.mockResolvedValue([
    { idBit: "b3", accionBit: "ALGO_NUEVO", fechaBit: new Date("2026-11-16T08:00:00Z"), historialBit: "{no es json", administrador: { nombreAdmin: "Regina" } },
  ]);
  const [evento] = await eventosDelPanel("empresa-sesion");
  expect(evento).toMatchObject({ action: "Otro", entity: "ALGO_NUEVO" });
  expect(JSON.stringify(evento)).not.toContain("no es json");
});
// simula la base: aplica filtro, cursor, orden y take sobre filas en memoria
type Fila = { idBit: string; accionBit: string; fechaBit: Date; historialBit: null; administrador: { nombreAdmin: string } };
function baseEnMemoria(filas: Fila[]) {
  mocks.findMany.mockImplementation(async (args: { where: { accionBit?: { in: string[] }; OR?: [{ fechaBit: { lt: Date } }, { fechaBit: Date; idBit: { gt: string } }] }; take: number }) => {
    const ordenadas = [...filas].sort((a, b) => b.fechaBit.getTime() - a.fechaBit.getTime() || a.idBit.localeCompare(b.idBit));
    return ordenadas
      .filter((f) => !args.where.accionBit || args.where.accionBit.in.includes(f.accionBit))
      .filter((f) => {
        if (!args.where.OR) return true;
        const [antes, empate] = args.where.OR;
        return f.fechaBit < antes.fechaBit.lt || (f.fechaBit.getTime() === empate.fechaBit.getTime() && f.idBit > empate.idBit.gt);
      })
      .slice(0, args.take);
  });
}
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

it("pagina con cursor sin repetir ni omitir eventos que comparten fecha", async () => {
  const misma = new Date("2026-12-01T10:00:00Z");
  const filas: Fila[] = Array.from({ length: 7 }, (_, i) => ({
    idBit: uuid(i + 1), accionBit: "LOGIN_OK", fechaBit: i < 4 ? misma : new Date(misma.getTime() - i * 60_000),
    historialBit: null, administrador: { nombreAdmin: "Regina" },
  }));
  baseEnMemoria(filas);

  const vistos: string[] = [];
  let cursor: string | null = null;
  let paginas = 0;
  do {
    const pagina = await paginaBitacora("empresa-sesion", { limite: 3, cursor: cursor ? decodificarCursor(cursor)! : undefined });
    vistos.push(...pagina.items.map((e) => e.id));
    cursor = pagina.nextCursor;
    paginas += 1;
  } while (cursor && paginas < 10);

  expect(paginas).toBe(3);
  expect(vistos).toEqual(filas.map((f) => f.idBit));
  expect(new Set(vistos).size).toBe(7);
});

it("el cursor apunta al último evento visible y no hay siguiente en la última página", async () => {
  const fecha = new Date("2026-12-01T10:00:00Z");
  baseEnMemoria([1, 2, 3].map((n) => ({ idBit: uuid(n), accionBit: "LOGIN_OK", fechaBit: fecha, historialBit: null, administrador: { nombreAdmin: "Regina" } })));
  const primera = await paginaBitacora("empresa-sesion", { limite: 2 });
  expect(primera.nextCursor).toBe(codificarCursor({ fecha, id: uuid(2) }));
  const ultima = await paginaBitacora("empresa-sesion", { limite: 2, cursor: decodificarCursor(primera.nextCursor!)! });
  expect(ultima.items.map((e) => e.id)).toEqual([uuid(3)]);
  expect(ultima.nextCursor).toBeNull();
});

it("traduce el filtro de acción a los códigos guardados en la base", async () => {
  mocks.findMany.mockResolvedValue([]);
  await paginaBitacora("empresa-sesion", { accion: "Eliminación" });
  expect(mocks.findMany.mock.calls[0][0].where).toEqual({ idEmp: "empresa-sesion", accionBit: { in: ["MAPA_ELIMINADO"] } });
  await paginaBitacora("empresa-sesion", { accion: "Acceso" });
  expect(mocks.findMany.mock.calls[1][0].where.accionBit.in).toEqual(expect.arrayContaining(["LOGIN_OK", "CIERRE_SESION", "CUENTA_ACTIVADA"]));
  expect(mocks.findMany.mock.calls[1][0].where.accionBit.in).not.toContain("MAPA_CREADO");
});
