import "server-only";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { AppError } from "@/lib/errors";

export async function authorizedAccount() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.idAdmin) return null;
  const account = await prisma.administrador.findUnique({
    where: { idAdmin: session.user.idAdmin },
    select: { idAdmin: true, nombreAdmin: true, correoAdmin: true, rolAdmin: true,
      empresa: { select: { idEmp: true, razonSocial: true, estatusEmp: true, estadoEmp: true, municipioEmp: true, logo: true } } },
  });
  if (!account || account.empresa.estatusEmp !== "ACTIVO") throw new AppError(403, "Acceso no disponible");
  return account;
}
