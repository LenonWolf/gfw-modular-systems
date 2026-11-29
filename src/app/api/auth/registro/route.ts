import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { registroSchema } from "@/lib/validation/onboarding";
import { hashPassword } from "@/lib/password";
import { registrarBitacora } from "@/lib/audit";
import { Errores, conManejoErrores } from "@/lib/errors";
import { randomUUID } from "node:crypto";
import { readRegistration } from "@/lib/server/registration-request";
import { withRegistrationLogo } from "@/lib/server/logo";
export const runtime = "nodejs";
// muchos importes

export const POST = conManejoErrores(async (req) => {

    // 1 - leer el body, si no es json valido, 400 generico
    const { body, logo } = await readRegistration(req);

    // 2 - validar con zod
    const datos = registroSchema.parse(body);

    // 3 - hasheo antes de revisar duplicados, para que tarde parecido si existe o no
    const contraseniaHash = await hashPassword(datos.contrasenia);

    // 4 - revisar duplicados
    // respuesta generica, no se dice cual campo choco
    const [empresaExiste, adminExistente] = await Promise.all([
        prisma.empresa.findFirst({
            where: { OR: [{correoEmp: datos.correoEmp}, {rfc: datos.rfc}]},
            select: {idEmp: true}
        }),
        prisma.administrador.findUnique({
            where: {correoAdmin: datos.correoAdmin},
            select: {idAdmin: true}
        }),
    ]);

    if (empresaExiste || adminExistente) {
        throw Errores.conflicto();
    }

    // 5 - se crea la empresa mas el admin y la bitacora en una transaccion
    // si lago falla, no queda nada a medias -w-
    const idEmp = randomUUID();
    await withRegistrationLogo(idEmp, logo, async (logoPath) => prisma.$transaction(async (tx) => {
        const empresa = await tx.empresa.create({
            data: {
                idEmp,
                logo: logoPath,
                razonSocial: datos.razonSocial,
                correoEmp: datos.correoEmp,
                rfc: datos.rfc,
                giro: datos.giro,
                estadoEmp: datos.estadoEmp,
                municipioEmp: datos.municipioEmp,
                estatusEmp: "ACTIVO",
            },
            select: {idEmp: true}
        });

        // el rol y el encargado los decide el servidor, no el cliente
        const admin = await tx.administrador.create({
            data: {
                idEmp: empresa.idEmp,
                nombreAdmin: datos.nombreAdmin,
                correoAdmin: datos.correoAdmin,
                contraseniaAdmin: contraseniaHash,
                rolAdmin: "ADMIN_EMPRESA",
                esEncargado: true,
            },
            select: {idAdmin: true}
        });

        await registrarBitacora(
            {
                idEmp: empresa.idEmp,
                idAdmin: admin.idAdmin,
                accion: "REGISTRO",
                entidad: "Empresa",
                detalle: { razonSocial: datos.razonSocial }, // sin contraseñas ni hashes
            },
            tx
        );
    }));

    // 6 - respuesta minima: nunca se devuelve hash, MFA ni ids
    return NextResponse.json({ok: true}, {status: 201});
});

// me duele la espalda