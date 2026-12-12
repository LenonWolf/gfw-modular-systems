import type { PanelAdmin } from "../panel-data";

export const adminStyles = {
    field:
        "mt-2 min-h-11 w-full min-w-0 rounded-lg border border-forest bg-sage px-3 py-2 text-sm text-deep",
    small: "font-mono text-xs uppercase tracking-widest",
} as const;

export function roleLabel(rol: PanelAdmin["rolAdmin"]) {
    if (rol === "SUPERADMIN") return "Superadministrador";
    if (rol === "ADMIN_EMPRESA") return "Administrador de empresa";
    return "Operador";
}

export function estaBloqueado(
    admin: Pick<PanelAdmin, "bloqueadoHasta">,
    now = Date.now(),
) {
    if (!admin.bloqueadoHasta) return false;
    const ts = new Date(admin.bloqueadoHasta).getTime();
    return !Number.isNaN(ts) && ts > now;
}