import { z } from "zod";
import mexico from "@/data/mexico.json";

export const states = mexico;
export const length = (value: string) => Array.from(value).length;
export const utf8Length = (value: string) => new TextEncoder().encode(value).length;
const hasControls = (value: string) =>
  Array.from(value).some((char) => {
    const code = char.codePointAt(0)!;
    return (
      code < 32 ||
      (code >= 127 && code <= 159) ||
      code === 0x061c ||
      (code >= 0x200e && code <= 0x200f) ||
      (code >= 0x202a && code <= 0x202e) ||
      (code >= 0x2066 && code <= 0x2069)
    );
  });
const clean = z
  .string()
  .refine(
    (v) => !hasControls(v),
    "Elimina los caracteres de control no permitidos.",
  )
  .transform((v) => v.trim().normalize("NFC"));
const text = (min: number, max: number) =>
  clean.refine(
    (v) => length(v) >= min && length(v) <= max,
    `Escribe entre ${min} y ${max} caracteres.`,
  );
export const emailSchema = clean
  .refine(
    (v) => length(v) <= 254 && z.email().safeParse(v).success,
    "Escribe un correo válido de hasta 254 caracteres.",
  )
  .transform((v) => {
    return v.toLowerCase();
  });

// SAT: AAA[A] + AAMMDD + homoclave. This checks structure, not fiscal registration.
// The two-digit year is only used to check calendar possibility (2000–2099).
export function isRfc(value: string) {
  const match = /^([A-ZÑ&]{3,4})(\d{2})(\d{2})(\d{2})([A-Z0-9]{3})$/.exec(
    value,
  );
  if (!match) return false;
  const year = 2000 + Number(match[2]),
    month = Number(match[3]),
    day = Number(match[4]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}
function validateMunicipality(
  data: { estadoEmp: string; municipioEmp: string },
  ctx: z.RefinementCtx,
) {
  const selectedState = states.find((state) => state.id === data.estadoEmp);
  if (!selectedState) return;

  if (!data.municipioEmp) {
    ctx.addIssue({
      code: "custom",
      path: ["municipioEmp"],
      message: "Selecciona un municipio o alcaldía.",
    });
  } else if (
    !selectedState.municipalities.some(
      (municipality) => municipality.id === data.municipioEmp,
    )
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["municipioEmp"],
      message: "Selecciona un municipio del estado indicado.",
    });
  }
}
export const companySchema = z
  .object({
    razonSocial: text(2, 150),
    correoEmp: emailSchema,
    rfc: clean
      .transform((v) => v.toUpperCase())
      .refine(
        isRfc,
        "Revisa el formato del RFC: 12 o 13 caracteres y una fecha válida.",
      ),
    giro: text(2, 100),
    estadoEmp: z
      .string()
      .refine(
        (id) => states.some((s) => s.id === id),
        "Selecciona un estado de México.",
      ),
    municipioEmp: z.string(),
  })
  .superRefine(validateMunicipality);
export function passwordRequirements(value: string) {
  return [
    { label: "Una mayúscula", met: /\p{Lu}/u.test(value) },
    { label: "Una minúscula", met: /\p{Ll}/u.test(value) },
    { label: "Un número", met: /[0-9]/.test(value) },
    { label: "Un símbolo especial", met: /[\p{P}\p{S}]/u.test(value) },
  ];
}
export const passwordSchema = z
  .string()
  .refine(
    (v) => length(v) >= 15,
    "Usa al menos 15 caracteres.",
  )
  .refine(
    (v) => utf8Length(v) <= 72,
    "La contraseña es demasiado larga. Usa una más corta.",
  )
  .refine(
    (v) => v.trim().length > 0,
    "La contraseña no puede contener solo espacios.",
  )
  .refine((v) => /\p{Lu}/u.test(v), "Incluye al menos una letra mayúscula.")
  .refine((v) => /\p{Ll}/u.test(v), "Incluye al menos una letra minúscula.")
  .refine((v) => /[0-9]/.test(v), "Incluye al menos un número.")
  .refine((v) => /[\p{P}\p{S}]/u.test(v), "Incluye al menos un símbolo especial, como !, @ o #.");
export const comparable = (value: string) =>
  value.trim().normalize("NFC").toLocaleLowerCase("es-MX");
export const adminSchema = z
  .object({
    nombreAdmin: text(2, 100),
    correoAdmin: emailSchema,
    contraseniaAdmin: passwordSchema,
    confirmarContrasenia: z.string().min(1, "Confirma tu contraseña."),
  })
  .superRefine((data, ctx) => {
    if (data.contraseniaAdmin !== data.confirmarContrasenia)
      ctx.addIssue({
        code: "custom",
        path: ["confirmarContrasenia"],
        message: "Las contraseñas no coinciden.",
      });
    if (
      [data.nombreAdmin, data.correoAdmin].some(
        (v) => comparable(v) === comparable(data.contraseniaAdmin),
      )
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["contraseniaAdmin"],
        message: "Elige una contraseña diferente de tu nombre y correo.",
      });
    }
  });
export const loginSchema = z.strictObject({
  correoAdmin: z.string().transform((value, ctx) => {
    const result = emailSchema.safeParse(value);
    if (!result.success) {
      ctx.addIssue({ code: "custom", message: value.trim()
        ? "Revisa tu correo. Por ejemplo: nombre@empresa.com."
        : "Ingresa el correo de tu cuenta." });
      return z.NEVER;
    }
    return result.data;
  }),
  contraseniaAdmin: z
    .string()
    .min(1, "Ingresa tu contraseña para continuar.")
    .refine(
      (v) => length(v) <= 128 && utf8Length(v) <= 72,
      "Revisa tu contraseña e inténtalo de nuevo.",
    ),
  codigoMFA: z.string().regex(/^\d{6}$/, "Revisa el código MFA.").optional(),
});
export const revalidarSesionSchema = z.strictObject({
  contraseniaAdmin: loginSchema.shape.contraseniaAdmin,
});
export type Company = z.input<typeof companySchema>;
export type Admin = z.input<typeof adminSchema>;
export type Registration = Company & Admin;
export const registroSchema = z.strictObject({
  ...companySchema.shape,
  nombreAdmin: adminSchema.shape.nombreAdmin,
  correoAdmin: emailSchema,
  contrasenia: passwordSchema,
}).superRefine((data, ctx) => {
  validateMunicipality(data, ctx);
  if ([data.nombreAdmin, data.correoAdmin].some((value) => comparable(value) === comparable(data.contrasenia))) {
    ctx.addIssue({ code: "custom", path: ["contrasenia"], message: "Elige una contraseña diferente de tu nombre y correo." });
  }
});
export type RegistroInput = z.output<typeof registroSchema>;
export type LoginInput = z.output<typeof loginSchema>;
export function registrationPayload(values: Registration): RegistroInput {
  const company = companySchema.parse(values);
  const admin = adminSchema.parse(values);
  return registroSchema.parse({ ...company, nombreAdmin: admin.nombreAdmin, correoAdmin: admin.correoAdmin, contrasenia: admin.contraseniaAdmin });
}
export type Errors = Record<string, string>;
export function errorsOf(result: z.ZodSafeParseResult<unknown>): Errors {
  const errors: Errors = {};
  if (!result.success)
    for (const issue of result.error.issues) {
      const key = String(issue.path[0]);
      if (!errors[key]) errors[key] = issue.message;
    }
  return errors;
}
