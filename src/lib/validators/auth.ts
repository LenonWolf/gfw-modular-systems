import type { z } from "zod";
import { registroSchema, loginSchema } from "@/lib/contracts/onboarding";

// reglas que debe poseer la contrasena:
// minimo 12 caracteres
// mayuscula y minuscula
// numero y simbolo
// bcrypt solo procesa los primeros 72 bytes, por eso el tope
    // identificadores, gracias por todo carrion perdon por tan poco
// 12 caracteres, 3 l3tras, 6 digitos de fecha y 3 de homoclave
// uso del strictObject para que rechace campos que no esperamos
// z.strictObject es lo que evita la asignacion masiva
// si alguien manda {"rolAdmin":"SUPERADMIN"} en el registro, se rechaza
// el rol lo decide el servidor, nunca el cliente
    // En login NO se aplica la política de complejidad, solo que venga algo.

export { registroSchema, loginSchema };
export type ReistroInput = z.infer<typeof registroSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
