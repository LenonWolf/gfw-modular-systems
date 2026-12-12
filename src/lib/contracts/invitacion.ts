import { z } from "zod";
import { passwordSchema } from "./onboarding";

export const VIGENCIA_INVITACION_HORAS = 24;

export const activarCuentaSchema = z
  .strictObject({
    token: z.string().min(1, "El token de invitación es obligatorio."),
    nuevaContrasenia: passwordSchema,
    confirmarContrasenia: z.string().min(1, "Confirma tu contraseña."),
  })
  .superRefine((data, ctx) => {
    if (data.nuevaContrasenia !== data.confirmarContrasenia) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmarContrasenia"],
        message: "Las contraseñas no coinciden.",
      });
    }
  });

export type ActivarCuentaInput = z.input<typeof activarCuentaSchema>;
