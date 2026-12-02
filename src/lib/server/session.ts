import "server-only";
import { cache } from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { AppError } from "@/lib/errors";

const getRequestSession = cache(() => getServerSession(authOptions));

// sesion con la que se puede confiar: existe y no fue invalidada por un cambio de credenciales
// un fallo temporal de base tambien se rechaza, pero sin marcarla como invalida
export const obtenerSesionValida = cache(async () => {
  const session = await getRequestSession();
  if (session?.authError || !session?.user?.idAdmin || session.invalido) return null;
  return session;
});

export const authorizedAccount = cache(async () => {
  const session = await getRequestSession();
  if (session?.authError) throw new AppError(503, "Servicio no disponible");
  if (!session?.user?.idAdmin || session.invalido) return null;
  const account = await prisma.administrador.findUnique({
    where: { idAdmin: session.user.idAdmin },
    select: { idAdmin: true, nombreAdmin: true, correoAdmin: true, rolAdmin: true,
      empresa: { select: { idEmp: true, razonSocial: true, estatusEmp: true, estadoEmp: true, municipioEmp: true, logo: true } } },
  });
  if (!account || account.empresa.estatusEmp !== "ACTIVO") throw new AppError(403, "Acceso no disponible");
  return account;
});
