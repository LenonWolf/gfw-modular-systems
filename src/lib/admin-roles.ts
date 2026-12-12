const ROLES_ADMIN = [
  ["OPERADOR", 1],
  ["ADMIN_EMPRESA", 2],
  ["SUPERADMIN", 3],
] as const;

export type RolAdministrador = (typeof ROLES_ADMIN)[number][0];

export function rangoRol(rol: string): number {
  return ROLES_ADMIN.find(([nombre]) => nombre === rol)?.[1] ?? 0;
}

export function rolesInferiores(rol: string): RolAdministrador[] {
  const rangoActor = rangoRol(rol);
  return ROLES_ADMIN
    .filter(([, rango]) => rango < rangoActor)
    .map(([nombre]) => nombre);
}

export function puedeGestionarRol(actor: string, objetivo: string): boolean {
  const rangoActor = rangoRol(actor);
  const rangoObjetivo = rangoRol(objetivo);
  return rangoActor > 0 && rangoObjetivo > 0 && rangoActor > rangoObjetivo;
}
