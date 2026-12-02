import "server-only";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { getToken } from "next-auth/jwt";
import { NextRequest } from "next/server";
import prisma from "./prisma";
import { loginSchema, revalidarSesionSchema } from "@/lib/validation/onboarding";
import { verifyPassword, verifyPasswordDummy } from "./password";
import { registrarBitacora } from "./audit";

const MAX_INTENTOS = 5; // RS-01
const BLOQUEO_MS = 15 * 60 * 1000; // 15 minutos
export const DURACION_SESION_SEGUNDOS = 30 * 60; // 30 minutos (pon 60 para pruebas locales)
const DURACION_SESION_MS = DURACION_SESION_SEGUNDOS * 1000;
const DURACION_REVALIDACION_SEGUNDOS = 60 * 60 * 2;
const DURACION_REVALIDACION_MS = DURACION_REVALIDACION_SEGUNDOS * 1000;

// una sesion solo vale si su marca coincide con la actual de la cuenta
// al restablecer la contraseña la marca cambia y las sesiones anteriores dejan de valer
// ante cualquier duda (marca ausente, cuenta borrada, error de base) la sesion se rechaza
// los errores de base se informan aparte para no invalidar la sesion para siempre
type CredencialesEstado = "valid" | "invalid" | "error";
async function credencialesVigentes(idAdmin: string, credV: unknown): Promise<CredencialesEstado> {
  if (typeof credV !== "number") return "invalid";
  try {
    const admin = await prisma.administrador.findUnique({
      where: { idAdmin },
      select: { credencialesActualizadasEn: true },
    });
    if (!admin) return "invalid";
    return admin.credencialesActualizadasEn.getTime() === credV ? "valid" : "invalid";
  } catch {
    return "error";
  }
}

type AdminAutenticacion = {
  idAdmin: string;
  idEmp: string;
  nombreAdmin: string;
  correoAdmin: string;
  rolAdmin: string;
  contraseniaAdmin: string;
  cuentaActivada: boolean;
  secretoMFA: string | null;
  intentosFallidos: number;
  bloqueadoHasta: Date | null;
  credencialesActualizadasEn: Date;
  empresa: { estatusEmp: string };
};

type TipoAutenticacion = "LOGIN" | "REVALIDACION";

async function autenticarAdministrador(
  admin: AdminAutenticacion | null,
  contraseniaAdmin: string,
  tipo: TipoAutenticacion,
) {
  if (!admin) {
    // Usuario inexistente: se compara contra un hash falso para que
    // tarde lo mismo que uno real.
    await verifyPasswordDummy(contraseniaAdmin);
    return null;
  }

  const ahora = new Date();

  // Cuenta bloqueada: mismo tiempo y misma respuesta
  if (admin.bloqueadoHasta && admin.bloqueadoHasta > ahora) {
    await verifyPasswordDummy(contraseniaAdmin);
    return null;
  }

  const valida = await verifyPassword(
    contraseniaAdmin,
    admin.contraseniaAdmin,
  );

  if (!valida) {
    // Si venía de un bloqueo ya vencido, el conteo empieza de cero
    const base = admin.bloqueadoHasta ? 0 : admin.intentosFallidos;
    const intentos = base + 1;
    const bloquear = intentos >= MAX_INTENTOS;
    const acciones =
      tipo === "LOGIN"
        ? { fallida: "LOGIN_FALLIDO", bloqueo: "LOGIN_BLOQUEO" }
        : {
            fallida: "REVALIDACION_FALLIDA",
            bloqueo: "REVALIDACION_BLOQUEO",
          };

    await prisma.administrador.update({
      where: { idAdmin: admin.idAdmin },
      data: {
        intentosFallidos: bloquear ? 0 : intentos,
        bloqueadoHasta: bloquear
          ? new Date(ahora.getTime() + BLOQUEO_MS)
          : null,
      },
    });

    await registrarBitacora({
      idEmp: admin.idEmp,
      idAdmin: admin.idAdmin,
      accion: bloquear ? acciones.bloqueo : acciones.fallida,
      entidad: "Administrador",
    });
    return null;
  }

  if (!admin.cuentaActivada) return null;

  // Empresa suspendida (RF10): se niega el acceso
  if (admin.empresa.estatusEmp !== "ACTIVO") return null;

  // TODO Paso 8: validar aquí el código TOTP si el admin tiene MFA
  if (admin.secretoMFA) return null;

  await prisma.administrador.update({
    where: { idAdmin: admin.idAdmin },
    data: { intentosFallidos: 0, bloqueadoHasta: null },
  });

  await registrarBitacora({
    idEmp: admin.idEmp,
    idAdmin: admin.idAdmin,
    accion: tipo === "LOGIN" ? "LOGIN_OK" : "REVALIDACION_OK",
    entidad: "Administrador",
  });

  return {
    id: admin.idAdmin,
    name: admin.nombreAdmin,
    email: admin.correoAdmin,
    rol: admin.rolAdmin,
    idEmp: admin.idEmp,
    credV: admin.credencialesActualizadasEn.getTime(),
  };
}

// SEC-AUTH-05: falla segura si el secreto falta o es débil
const secret = process.env.NEXTAUTH_SECRET;
if (!secret || secret.length < 32) {
  throw new Error("NEXTAUTH_SECRET no está configurado o es demasiado corto");
}

const providerCredenciales = CredentialsProvider({
  name: "Credenciales",
  credentials: {
    correoAdmin: { type: "email" },
    contraseniaAdmin: { type: "password" },
  },

  // Siempre `return null` al fallar: nunca revelar el motivo.
  async authorize(credentials) {
    const parsed = loginSchema.safeParse({
      correoAdmin: credentials?.correoAdmin,
      contraseniaAdmin: credentials?.contraseniaAdmin,
    });
    if (!parsed.success) return null;
    const { correoAdmin, contraseniaAdmin } = parsed.data;

    try {
      const admin = await prisma.administrador.findUnique({
        where: { correoAdmin },
        include: { empresa: { select: { estatusEmp: true } } },
      });
      return await autenticarAdministrador(admin, contraseniaAdmin, "LOGIN");
    } catch (error) {
      console.error("[AUTH_ERROR]", {
        type: error instanceof Error ? error.name : "UnknownError",
      });
      return null;
    }
  },
});

const providerRevalidacion = CredentialsProvider({
  id: "revalidar",
  name: "Revalidar sesión",
  credentials: {
    contraseniaAdmin: { type: "password" },
  },

  async authorize(credentials, req) {
    const camposProtocolo = new Set([
      "csrfToken",
      "callbackUrl",
      "json",
      "redirect",
    ]);
    if (
      Object.keys(credentials ?? {}).some(
        (campo) => campo !== "contraseniaAdmin" && !camposProtocolo.has(campo),
      )
    ) {
      return null;
    }

    const parsed = revalidarSesionSchema.safeParse({
      contraseniaAdmin: credentials?.contraseniaAdmin,
    });
    if (!parsed.success) return null;

    try {
      const request = new NextRequest("http://localhost", {
        headers: new Headers(req.headers),
      });
      const token = await getToken({
        req: request,
        secret,
        secureCookie: process.env.NODE_ENV === "production",
      });

      if (
        !token?.idAdmin ||
        typeof token.credV !== "number" ||
        typeof token.revalidableHasta !== "number" ||
        Date.now() >= token.revalidableHasta
      ) {
        await verifyPasswordDummy(parsed.data.contraseniaAdmin);
        return null;
      }

      const admin = await prisma.administrador.findUnique({
        where: { idAdmin: token.idAdmin },
        include: { empresa: { select: { estatusEmp: true } } },
      });
      if (
        !admin ||
        admin.credencialesActualizadasEn.getTime() !== token.credV
      ) {
        await verifyPasswordDummy(parsed.data.contraseniaAdmin);
        return null;
      }

      return await autenticarAdministrador(
        admin,
        parsed.data.contraseniaAdmin,
        "REVALIDACION",
      );
    } catch (error) {
      console.error("[AUTH_ERROR]", {
        type: error instanceof Error ? error.name : "UnknownError",
      });
      return null;
    }
  },
});

export const authOptions: NextAuthOptions = {
  secret,
  session: { strategy: "jwt", maxAge: DURACION_REVALIDACION_SEGUNDOS }, // 8 horas anteriormente; cookie de revalidación 2 horas
  useSecureCookies: process.env.NODE_ENV === "production", // Secure
  pages: { signIn: "/iniciar-sesion", error: "/iniciar-sesion" },

  providers: [providerCredenciales, providerRevalidacion],

  callbacks: {
    // Lo que va dentro del JWT (solo al iniciar sesión viene `user`)
    async jwt({ token, user }) {
      if (user) {
        token.idAdmin = user.id;
        token.rol = user.rol;
        token.idEmp = user.idEmp;
        token.credV = user.credV;
        token.expiraEn = Date.now() + DURACION_SESION_MS;
        token.revalidableHasta = Date.now() + DURACION_REVALIDACION_MS;
        token.invalido = false;
        token.authError = false;
      } else if (token.idAdmin) {
        const expirado =
          typeof token.expiraEn !== "number" || Date.now() >= token.expiraEn;

        if (expirado) {
          token.invalido = true;
          token.authError = false;
          return token;
        }

        // sesiones ya emitidas: se revisa que sigan vigentes
        const estado = await credencialesVigentes(token.idAdmin, token.credV);
        if (estado === "valid") {
          token.invalido = false;
          token.authError = false;
        } else if (estado === "invalid") {
          token.invalido = true;
          token.authError = false;
        } else {
          // no se persiste la invalidez: el siguiente intento puede recuperarse
          token.authError = true;
        }
      } else {
        token.authError = false;
      }
      return token;
    },

    // Lo que ve el cliente en la sesión
    async session({ session, token }) {
      session.user.idAdmin = token.idAdmin;
      session.user.rol = token.rol;
      session.user.idEmp = token.idEmp;
      session.expiraEn = token.expiraEn;
      session.revalidableHasta = token.revalidableHasta;
      session.invalido = token.invalido === true;
      session.authError = token.authError === true;
      return session;
    },
  },

  events: {
    // con JWT, el evento de cierre de sesion trae el token de quien salio
    async signOut({ token }) {
      if (!token?.idAdmin || !token?.idEmp) return;
      try {
        await registrarBitacora({ idEmp: token.idEmp, idAdmin: token.idAdmin, accion: "CIERRE_SESION", entidad: "Administrador" });
      } catch {
        console.error("[BITACORA_ERROR]", { accion: "CIERRE_SESION" });
      }
    },
  },
  
};
