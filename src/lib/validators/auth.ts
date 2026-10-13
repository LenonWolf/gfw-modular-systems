import { z } from "zod";

const texto = (min: number, max: number) =>
    z.string().trim().min(min).max(max);

const correo = z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email().max(254));


// reglas que debe poseer la contrasena:
// minimo 12 caracteres
// mayuscula y minuscula
// numero y simbolo
// bcrypt solo procesa los primeros 72 bytes, por eso el tope
const contrasenia = z
    .string()
    .min(12, "Mínimo 12 caracteres")
    // identificadores, gracias por todo carrion perdon por tan poco
    .regex(/[a-z]/, "Debe incluir una minúscula")
    .regex(/[A-Z]/, "Debe incluir una mayúscula")
    .regex(/\d/, "Debe incluir un número")
    .regex(/[^A-Za-z0-9]/, "Debe incluir un símbolo")
    .refine((v)=> new TextEncoder().encode(v).length <= 72, "Máximo 72 bytes");

// 12 caracteres, 3 l3tras, 6 digitos de fecha y 3 de homoclave
const rfc = z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-ZÑ&]{3}\d{6}[A-Z0-9]{3}$/, "RFC inválido");

// uso del strictObject para que rechace campos que no esperamos
// z.strictObject es lo que evita la asignacion masiva
// si alguien manda {"rolAdmin":"SUPERADMIN"} en el registro, se rechaza
// el rol lo decide el servidor, nunca el cliente
export const registroSchema = z.strictObject({
    razonSocial: texto(2, 150),
    correoEmp: correo,
    rfc,
    giro: texto(2, 100),
    estadoEmp: texto(2, 80),
    municipioEmp: texto(2, 80),
    nombreAdmin: texto(2, 100),
    correoAdmin: correo,
    contrasenia,
});

export const loginSchema = z.strictObject({
    correoAdmin: correo,
    // En login NO se aplica la política de complejidad, solo que venga algo.
    contraseniaAdmin: z.string().min(1).max(128),
    codigoMFA: z
        .string()
        .regex(/^\d{6}$/)
        .optional(),
});

export type ReistroInput = z.infer<typeof registroSchema>;
export type LoginInput = z.infer<typeof loginSchema>;