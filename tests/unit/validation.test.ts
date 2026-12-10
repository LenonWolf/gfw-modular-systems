import { describe, expect, it } from "vitest";
import { adminSchema, companySchema, emailSchema, isRfc, loginSchema, passwordSchema, revalidarSesionSchema, states } from "../../src/lib/validation/onboarding";
import { checkLogoDimensions, checkLogoHeader } from "../../src/lib/validation/logo";
import { activarCuentaSchema, VIGENCIA_INVITACION_HORAS } from "../../src/lib/contracts/invitacion";
import { BITACORA_LIMITE_DEFECTO, codificarCursor, leerBitacoraQuery } from "../../src/lib/validation/panel";

const company = { razonSocial: "Empresa de prueba", correoEmp: "demo@example.com", rfc: "ABC200101AB1", giro: "Consultoría", estadoEmp: "16", municipioEmp: "16053" };
const admin = { nombreAdmin: "María O'Connor", correoAdmin: "demo@example.com", contraseniaAdmin: "Una frase de prueba 2026!", confirmarContrasenia: "Una frase de prueba 2026!" };
describe("Catálogo geográfico", () => {
  it("contains the entire source snapshot with consistent unique keys", () => {
    expect(states).toHaveLength(32);
    const municipalities = states.flatMap((s) => s.municipalities);
    expect(municipalities).toHaveLength(2478);
    expect(new Set(municipalities.map((m) => m.id)).size).toBe(municipalities.length);
    for (const state of states) {
      expect(state.municipalities.length).toBeGreaterThan(0);
      expect(state.municipalities.every((m) => m.id.startsWith(state.id))).toBe(true);
    }
  });
  it("rejects mismatched and fabricated state/municipality values", () => {
    expect(companySchema.safeParse(company).success).toBe(true);
    expect(companySchema.safeParse({ ...company, estadoEmp: "01" }).success).toBe(false);
    expect(companySchema.safeParse({ ...company, estadoEmp: "99" }).success).toBe(false);
    expect(companySchema.safeParse({ ...company, municipioEmp: "16999" }).success).toBe(false);
  });
  it("only validates the municipality after a state is selected", () => {
    const withoutState = companySchema.safeParse({
      ...company,
      estadoEmp: "",
      municipioEmp: "",
    });
    expect(withoutState.success).toBe(false);
    if (!withoutState.success) {
      expect(
        withoutState.error.issues.some(
          (issue) => issue.path[0] === "municipioEmp",
        ),
      ).toBe(false);
    }

    const withoutMunicipality = companySchema.safeParse({
      ...company,
      municipioEmp: "",
    });
    expect(withoutMunicipality.success).toBe(false);
    if (!withoutMunicipality.success) {
      expect(
        withoutMunicipality.error.issues.some(
          (issue) => issue.path[0] === "municipioEmp",
        ),
      ).toBe(true);
    }
  });
});
describe("Text and email", () => {
  it.each([2, 150])("accepts company name boundary %i", (n) => expect(companySchema.safeParse({ ...company, razonSocial: "Á".repeat(n) }).success).toBe(true));
  it.each([0, 1, 151])("rejects company name boundary %i", (n) => expect(companySchema.safeParse({ ...company, razonSocial: "a".repeat(n) }).success).toBe(false));
  it.each([2, 100])("accepts activity and name boundary %i", (n) => {
    expect(companySchema.safeParse({ ...company, giro: "é".repeat(n) }).success).toBe(true);
    expect(adminSchema.safeParse({ ...admin, nombreAdmin: "é".repeat(n) }).success).toBe(true);
  });
  it("rejects excessive and empty input, controls and bidi", () => {
    for (const value of [" ", "\t", "Nombre\u202e", "N\u0000ombre", "a".repeat(101)]) expect(adminSchema.safeParse({ ...admin, nombreAdmin: value }).success).toBe(false);
  });
  it("keeps punctuation and normalizes decomposed accents", () => {
    expect(adminSchema.parse(admin).nombreAdmin).toBe("María O'Connor");
    expect(companySchema.parse({ ...company, razonSocial: "  Jose\u0301 & Asociados  " }).razonSocial).toBe("José & Asociados");
  });
  it("validates emails, normalizes casing and accepts same corporate/admin address", () => {
    expect(emailSchema.parse(" Name@EXAMPLE.COM ")).toBe("name@example.com");
    for (const value of ["no-email", "a @example.com", "a@", "a\n@example.com", "a".repeat(255) + "@example.com"]) expect(emailSchema.safeParse(value).success).toBe(false);
    expect(companySchema.safeParse(company).success && adminSchema.safeParse(admin).success).toBe(true);
  });
});
describe("RFC format only", () => {
  it.each(["ABC200101AB1", "ABCD200229AB1", "Ñ&A200101AB1"])("accepts structurally valid %s", (rfc) => expect(isRfc(rfc)).toBe(true));
  it.each(["ABC200230AB1", "ABC201301AB1", "ABC200000AB1", "ABC210229AB1", "ABC200101AB!", "ABC200101AB11"])("rejects invalid %s", (rfc) => expect(isRfc(rfc)).toBe(false));
  it("normalizes casing and external whitespace", () => expect(companySchema.parse({ ...company, rfc: " abc200101ab1 " }).rfc).toBe("ABC200101AB1"));
});
describe("Passwords", () => {
  it.each([[14, false], [15, true], [72, true], [73, false]] as const)("enforces character/byte boundary %i", (n, valid) => expect(passwordSchema.safeParse("Aa1!" + "x".repeat(n - 4)).success).toBe(valid));
  it("checks UTF-8 bytes independently of code points", () => {expect(passwordSchema.safeParse("Aa1!" + "\u00e9".repeat(34)).success).toBe(true);expect(passwordSchema.safeParse("Aa1!" + "\u00e9".repeat(35)).success).toBe(false);});
  it.each(["una frase larga 123!", "Una frase larga sin números!", "Una frase larga 123"])("rejects missing character requirements: %s", (value) => expect(passwordSchema.safeParse(value).success).toBe(false));
  it("uses helpful login messages without changing registration email copy", () => {
    const result = loginSchema.safeParse({ correoAdmin: "invalid", contraseniaAdmin: "" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues.map((issue) => issue.message)).toEqual(["Revisa tu correo. Por ejemplo: nombre@empresa.com.", "Ingresa tu contraseña para continuar."]);
    const registrationEmail = emailSchema.safeParse("invalid");
    if (!registrationEmail.success) expect(registrationEmail.error.issues[0].message).toContain("254");
  });
  it("preserves exact password including spaces and validates required character types", () => {
    const value = "  Una frase memorable 1!  ";
    expect(passwordSchema.parse(value)).toBe(value);
    expect(passwordSchema.safeParse(" ".repeat(20)).success).toBe(false);
  });
  it("rejects mismatch and matching identity values", () => {
    expect(adminSchema.safeParse({ ...admin, confirmarContrasenia: "otra frase diferente" }).success).toBe(false);
    expect(adminSchema.safeParse({ ...admin, contraseniaAdmin: admin.correoAdmin, confirmarContrasenia: admin.correoAdmin }).success).toBe(false);
    expect(adminSchema.safeParse({ ...admin, nombreAdmin: admin.contraseniaAdmin }).success).toBe(false);
  });
  it("does not impose registration policy at login", () => {
    expect(loginSchema.safeParse({ correoAdmin: admin.correoAdmin, contraseniaAdmin: "x" }).success).toBe(true);
    expect(loginSchema.safeParse({ correoAdmin: admin.correoAdmin, contraseniaAdmin: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ correoAdmin: admin.correoAdmin, contraseniaAdmin: "x".repeat(129) }).success).toBe(false);
  });
  it("accepts only the password for session revalidation", () => {
    expect(revalidarSesionSchema.safeParse({ contraseniaAdmin: "x" }).success).toBe(true);
    expect(revalidarSesionSchema.safeParse({ contraseniaAdmin: "x", correoAdmin: admin.correoAdmin }).success).toBe(false);
    expect(revalidarSesionSchema.safeParse({ contraseniaAdmin: "" }).success).toBe(false);
  });
});
describe("Invitaciones de administradores", () => {
  const activation = {
    token: "token-de-invitacion",
    nuevaContrasenia: "Una frase de prueba 2026!",
    confirmarContrasenia: "Una frase de prueba 2026!",
  };

  it("acepta datos válidos y establece 24 horas de vigencia", () => {
    expect(activarCuentaSchema.safeParse(activation).success).toBe(true);
    expect(VIGENCIA_INVITACION_HORAS).toBe(24);
  });

  it("reutiliza las reglas de contraseña, exige coincidencia y rechaza campos extra", () => {
    expect(activarCuentaSchema.safeParse({ ...activation, nuevaContrasenia: "corta" }).success).toBe(false);
    expect(activarCuentaSchema.safeParse({ ...activation, confirmarContrasenia: "Otra frase de prueba 2026!" }).success).toBe(false);
    expect(activarCuentaSchema.safeParse({ ...activation, idAdmin: "administrador-manipulado" }).success).toBe(false);
    expect(activarCuentaSchema.safeParse({ ...activation, token: "" }).success).toBe(false);
  });
});
describe("Logo checks", () => {
  const png = new Uint8Array([137,80,78,71,13,10,26,10]);
  it("accepts allowed signatures", () => {
    expect(() => checkLogoHeader("logo.PNG", "image/png", 2097152, png)).not.toThrow();
    expect(() => checkLogoHeader("logo.jpg", "image/jpeg", 50, new Uint8Array([255,216,255]))).not.toThrow();
    expect(() => checkLogoHeader("logo.webp", "image/webp", 50, new TextEncoder().encode("RIFF1234WEBP"))).not.toThrow();
  });
  it("rejects empty, oversized, disguised, SVG and incompatible images", () => {
    for (const size of [0,2097153]) expect(() => checkLogoHeader("a.png", "image/png", size, png)).toThrow();
    expect(() => checkLogoHeader("a.jpg", "image/png", 20, png)).toThrow();
    expect(() => checkLogoHeader("a.png", "image/png", 20, new Uint8Array([77,90]))).toThrow();
    expect(() => checkLogoHeader("a.svg", "image/svg+xml", 20, png)).toThrow();
  });
  it("enforces dimension and total pixel limits", () => {
    expect(() => checkLogoDimensions(4000,4000)).not.toThrow();
    for (const [w,h] of [[0,10],[4097,10],[4096,4096]]) expect(() => checkLogoDimensions(w,h)).toThrow();
  });
});

describe("Consulta paginada de la bitácora", () => {
  const id = "0b6f2f0e-7a3c-4c1d-9b8e-2f6a1d3c4e5f";
  const leer = (query: string) => leerBitacoraQuery(new URLSearchParams(query));

  it("usa valores por defecto y acepta un cursor emitido por el servidor", () => {
    expect(leer("")).toMatchObject({ success: true, data: { accion: "Todas", limite: BITACORA_LIMITE_DEFECTO, cursor: undefined } });
    const fecha = new Date("2026-12-01T10:00:00.000Z");
    const resultado = leer(`accion=Eliminación&limite=5&cursor=${codificarCursor({ fecha, id })}`);
    expect(resultado.success).toBe(true);
    expect(resultado.data?.cursor).toEqual({ fecha, id });
    expect(resultado.data?.accion).toBe("Eliminación");
  });

  it.each(["no-es-base64!", btoa("2026-12-01|no-uuid"), btoa(`ayer|${id}`), btoa(`2026-12-01T10:00:00.000Z|${id}|extra`)])("rechaza el cursor mal formado %s", (cursor) => {
    const resultado = leer(`cursor=${encodeURIComponent(cursor)}`);
    expect(resultado.success).toBe(false);
    expect(resultado.error?.issues[0].message).toBe("La página solicitada no es válida.");
  });

  it.each(["0", "51", "2.5", "veinte"])("rechaza el límite fuera de rango %s", (limite) => {
    expect(leer(`limite=${limite}`).success).toBe(false);
  });

  it("rechaza acciones que no existen", () => {
    expect(leer("accion=Borrado").success).toBe(false);
  });
});
