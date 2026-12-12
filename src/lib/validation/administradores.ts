import { z } from "zod";
import { adminSchema, emailSchema, errorsOf, type Errors } from "@/lib/contracts/onboarding";

export const rolAsignableSchema = z.enum(["ADMIN_EMPRESA", "OPERADOR"], {
  message: "Selecciona un rol válido.",
});

export type RolAsignable = z.infer<typeof rolAsignableSchema>;

export const crearAdministradorSchema = z
  .strictObject({
    nombreAdmin: adminSchema.shape.nombreAdmin,
    correoAdmin: emailSchema,
    rolAdmin: rolAsignableSchema,
  });

export type CrearAdministradorInput = z.output<typeof crearAdministradorSchema>;

export const idAdminSchema = z.string().uuid("Identificador de administrador inválido.");

export const desbloquearAdministradorSchema = z.strictObject({
  accion: z.literal("desbloquear"),
});

export const cambiarRolAdministradorSchema = z.strictObject({
  accion: z.literal("cambiar_rol"),
  rolAdmin: rolAsignableSchema,
});

export const actualizarAdministradorSchema = z.union([
  desbloquearAdministradorSchema,
  cambiarRolAdministradorSchema,
]);

export type DesbloquearAdministradorInput = z.output<typeof desbloquearAdministradorSchema>;
export type CambiarRolAdministradorInput = z.output<typeof cambiarRolAdministradorSchema>;
export type ActualizarAdministradorInput = z.output<typeof actualizarAdministradorSchema>;

export function validarCrearAdministrador(input: unknown): {
  success: boolean;
  data?: CrearAdministradorInput;
  errors: Errors;
} {
  const result = crearAdministradorSchema.safeParse(input);
  return {
    success: result.success,
    data: result.success ? result.data : undefined,
    errors: errorsOf(result),
  };
}
