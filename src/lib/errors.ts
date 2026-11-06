import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";

export class AppError extends Error {
    constructor(
        public status: number,
        message: string,
    ) {
        super(message);
    }
}

export const Errores = {
    noAutenticado: () => new AppError(401, "No autenticado"),
    prohibido: () => new AppError(403, "Acceso denegado"),
    noEncontrado: () => new AppError(404, "Recurso no encontrado"),
    conflicto: () => new AppError(409, "No se pudo completar la operación"),
};

export function manejarError(error: unknown) {
    if (error instanceof AppError) {
        return NextResponse.json({error: error.message}, {status: error.status});
    }

    if (error instanceof ZodError) {
        // solo dice que campos fallaron, no los valores que recibio
        const campos = [
            ...new Set(error.issues.map((i) => i.path.join(".")).filter(Boolean)),
        ];
        return NextResponse.json({ error: "Datos inválidos", campos }, { status: 400 });
    }

    // violacion de unicidad (correo o RFC) mensaje generico
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return NextResponse.json(
            { error: "No se pudo completar la operación" },
            { status: 409 },
        );
    }

    // cualquier otra cosa se mandara detalles a los logs del servidor
    console.error("[ERROR]", { type: error instanceof Error ? error.name : "UnknownError" });
    return NextResponse.json({error: "Error interno del servidor"}, {status: 500});
}

// envuelve un handler para tener try catch global sin repetirlo
export function conManejoErrores<A extends unknown[]>(
    handler: (req: Request, ...args: A) => Promise<Response>
) {
    return async (req: Request, ...args: A) => {
        try {
            return await handler(req, ...args);
        } catch (e) {
            return manejarError(e);
        }
    };
}