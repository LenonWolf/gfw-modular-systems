import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import prisma from "./prisma";
import { loginSchema } from "./validators/auth";
import { verifyPassword, verifyPasswordDummy } from "./password";
import { registrarBitacora } from "./audit";

const MAX_INTENTOS = 5;
const BLOQUEO_MS = 15 * 60 * 1000; // 15min

export const authOptions: NextAuthOptions = {
    session: {strategy: "jwt", maxAge: 60 * 60 * 8}, // 8horas
    useSecureCookies: process.env.NODE_ENV === "production", //secure
    pages: {signIn: "/login", error: "/login"},

    providers: [
        CredentialsProvider({
            name: "Credenciales",
            credentials: {
                correo: {type: "email"},
                contrasenia: {type: "passwprd"},
            },

            async authorize(credentials) {
                const parsed = loginSchema.safeParse({
                    correo: credentials?.correo,
                    constrasenia: credentials?.contrasenia
                });
                if (!parsed.success) return null;
                const { correo, contrasenia } = parsed.data;

                const admin = await prisma.administrador.findUnique({
                    where: {correoAdmin: correo},
                    include: {empresa: {select: {estatusEmp: true}}}
                });

                // si hay un suuario inexistente comparamos contra un hash falso para despistar al enemigo
                if (!admin) {
                    await verifyPasswordDummy(contrasenia);
                    return null;
                }

                const ahora = new Date();

                if (admin.bloqueadoHasta && admin.bloqueadoHasta > ahora) {
                    await verifyPasswordDummy(contrasenia);
                    return null;
                }

                const valida = await verifyPassword(contrasenia, admin.contraseniaAdmin);

                if (!valida) {
                    const base = admin.bloqueadoHasta ? 0 : admin.intentosFallidos;
                    const intentos = base + 1;
                    const bloquear = intentos >= MAX_INTENTOS;

                    await prisma.administrador.update({
                        where: {idAdmin: admin.idAdmin},
                        data: {
                            intentosFallidos: bloquear ? 0 : intentos,
                            bloqueadoHasta: bloquear ? new Date(ahora.getTime() + BLOQUEO_MS) : null,
                        },
                    });

                    await registrarBitacora({
                        idEmp: admin.idEmp,
                        idAdmin: admin.idAdmin,
                        accion: bloquear ? "LOGIN_BLOQUEO" : "LOGIN_FALLIDO",
                        entidad: "Administrador",
                    });
                    return null;
                }

                // empresa suspendida, se nieg acceso
                if (admin.empresa.estatusEmp === "SUSPENDIDA") return null;

                await prisma.administrador.update({
                    where: {idAdmin: admin.idAdmin},
                    data: {intentosFallidos: 0, bloqueadoHasta: null},
                });

                await registrarBitacora({
                    idEmp: admin.idEmp,
                    idAdmin: admin.idAdmin,
                    accion: "LOGIN_OK",
                    entidad: "Administrador",
                });

                return {
                    id: admin.idAdmin,
                    name: admin.nombreAdmin,
                    email: admin.correoAdmin,
                    rol: admin.rolAdmin ?? "ADMIN",
                    idEmp: admin.idEmp,
                };
            },
        }),
    ],

    callbacks: {
        // lo que va dentro del JWT (solo al iniciar sesion viene user)
        async jwt({ token, user }) {
            if (user) {
                token.idAdmin = user.id;
                token.rol = user.rol;
                token.idEmp = user.idEmp;
            }
            return token;
        },

        // lo que ve el cliente en la sesion
        async session({ session, token }) {
            session.user.idAdmin = token.idAdmin;
            session.user.rol = token.rol;
            session.user.idEmp = token.idEmp;
            return session;
        },
    },
};