import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { colors } from "@lenonwolf/scre-design-system";

// Los nombres difieren entre la app y la biblioteca: ver docs/brand-guidelines.md
// ("Tokens de la app y de la biblioteca").
const equivalencias = {
  "--mint": "mint",
  "--sage": "surface",
  "--green": "medium",
  "--forest": "green",
  "--deep": "deep",
  "--error-text": "errorText",
  "--error-surface": "errorSurface",
  "--error-border": "errorBorder",
} as const satisfies Record<string, keyof typeof colors>;

function variablesRaiz(css: string) {
  const raiz = css.match(/:root\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
  const variables = new Map<string, string>();
  for (const [, nombre, valor] of raiz.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    variables.set(nombre, valor.trim().toLowerCase());
  }
  return variables;
}

function diferencias(css: string) {
  const variables = variablesRaiz(css);
  return Object.entries(equivalencias).flatMap(([variable, token]) => {
    const app = variables.get(variable);
    const biblioteca = colors[token].toLowerCase();
    return app === biblioteca ? [] : [`${variable}=${app ?? "(falta)"} ≠ colors.${token}=${biblioteca}`];
  });
}

const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

describe("tokens de diseño", () => {
  it("las variables de globals.css coinciden con colors de la biblioteca", () => {
    expect(diferencias(css)).toEqual([]);
  });

  it("detecta un color alterado en una copia de prueba", () => {
    const alterado = css.replace(/--forest:\s*#315c48;/i, "--forest: #315c49;");
    expect(alterado).not.toBe(css);
    expect(diferencias(alterado)).toEqual(["--forest=#315c49 ≠ colors.green=#315c48"]);
  });

  it("detecta una variable que falta", () => {
    const sinVariable = css.replace(/--error-text:[^;]+;/, "");
    expect(diferencias(sinVariable)).toEqual(["--error-text=(falta) ≠ colors.errorText=#7f1d1d"]);
  });
});
