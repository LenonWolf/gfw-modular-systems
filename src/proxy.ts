import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import prisma from "@/lib/prisma";

// rutas que solo puede ver un admin con sesion
const RUTAS_PRIVADAS = ["/panel", "/map"];
// rutas que no tiene sentido ver si ya iniciaste sesion
const RUTAS_AUTH = ["/log-in", "/sign-up"];

function coincide(pathname: string, rutas: string[]) {
    return rutas.some((r) => pathname === r || pathname.startsWith(`${r}/`));
}

// confirma en la base que la sesion no fue invalidada
// ante cualquier error se toma como no vigente
async function sesionVigente(idAdmin: string, credV: unknown) {
    if (typeof credV !== "number") return false;
    
    try {
        const admin = await prisma.administrador.findUnique({
            where: { idAdmin },
            select: { credencialesActualizadasEn: true },
        });
        return admin?.credencialesActualizadasEn.getTime() === credV;
    } catch {
        return false;
    }
}

export async function proxy(req: NextRequest) {
    
    const { pathname } = req.nextUrl;
    const esPrivada = coincide(pathname, RUTAS_PRIVADAS);
    const esAuth = coincide(pathname, RUTAS_AUTH);
    
    if (!esPrivada && !esAuth) return NextResponse.next();
    
    let token = null;
    try {
        token = await getToken({
            req,
            secret: process.env.NEXTAUTH_SECRET,
            // igual que useSecureCookies en authOptions, si no, no encuentra la cookie en produccion
            secureCookie: process.env.NODE_ENV === "production",
        });
    } catch {
        token = null; // token corrupto o alterado = sin sesion
    }
    
    const tieneToken = Boolean(token?.idAdmin) && token?.invalido !== true;
    
    // 1. sin sesion intentando entrar a una ruta privada -> /log-in
    if (esPrivada && !tieneToken) {
        return NextResponse.redirect(new URL("/log-in", req.url));
    }
    // 2. con sesion intentando entrar a /log-in o /sign-up -> /panel; se revisa en la base para no mandar al panel una sesion ya invalidada
    if (esAuth && token && tieneToken && (await sesionVigente(token.idAdmin, token.credV))) {
        return NextResponse.redirect(new URL("/panel", req.url));
    }
    
    return NextResponse.next();
}

export const config = {
    matcher: ["/panel/:path*", "/mapa/:path*", "/log-in", "/sign-up"],
};