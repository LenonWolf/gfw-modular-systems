import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ default: { bitacora: { findMany: mocks.findMany } } }));

import { eventosDelPanel } from "@/lib/server/panel-bitacora";

beforeEach(() => { vi.resetAllMocks(); });

it("consulta solo la bitácora de la empresa indicada, de la más reciente a la más antigua", async () => {
  mocks.findMany.mockResolvedValue([]);
  await eventosDelPanel("empresa-sesion");
  const args = mocks.findMany.mock.calls[0][0];
  expect(args.where).toEqual({ idEmp: "empresa-sesion" });
  expect(args.orderBy[0]).toEqual({ fechaBit: "desc" });
  expect(args.take).toBe(50);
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