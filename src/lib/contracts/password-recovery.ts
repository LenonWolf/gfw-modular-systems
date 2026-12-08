import { z } from "zod";
import { emailSchema, passwordSchema } from "./onboarding";

// valores compartidos entre la UI y el servidor
export const CODIGO_LONGITUD = 6;
export const COOLDOWN_REENVIO_SEGUNDOS = 60;
export const VIGENCIA_CODIGO_MINUTOS = 10;
export const MENSAJE_SOLICITUD_NEUTRAL =
  "Si el correo está registrado, recibirás un código de verificación.";

// el correo es opcional: al reenviar se usa el que viaja en la cookie del flujo
export const solicitarRecuperacionSchema = z.strictObject({
  correoAdmin: emailSchema.optional(),
});

export const solicitarCorreoRecuperacionSchema = z.strictObject({
  correoAdmin: z.string().transform((value, ctx) => {
    const result = emailSchema.safeParse(value);
    if (!result.success) {
      ctx.addIssue({
        code: "custom",
        message: value.trim()
          ? "Revisa tu correo. Por ejemplo: nombre@empresa.com."
          : "Ingresa el correo de tu cuenta.",
      });
      return z.NEVER;
    }
    return result.data;
  }),
});

export const codigoSchema = z.strictObject({
  codigo: z.string().regex(/^\d{6}$/, "Escribe los 6 dígitos del código."),
});

export const nuevaContraseniaSchema = z
  .strictObject({
    contrasenia: passwordSchema,
    confirmarContrasenia: z.string().min(1, "Confirma tu contraseña."),
  })
  .superRefine((data, ctx) => {
    if (data.contrasenia !== data.confirmarContrasenia) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmarContrasenia"],
        message: "Las contraseñas no coinciden.",
      });
    }
  });

export type NuevaContraseniaInput = z.input<typeof nuevaContraseniaSchema>;

// j***@empresa.mx: sirve para mostrar el destino sin exponer el correo completo
export function enmascararCorreo(correo: string): string {
  const [local = "", dominio = ""] = correo.split("@");
  const inicio = Array.from(local)[0] ?? "";
  return `${inicio}***@${dominio}`;
}
