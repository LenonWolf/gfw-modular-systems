import { describe, expect, it } from "vitest";
import { queryKeys } from "@/lib/query/query-keys";

describe("claves del panel", () => {
  it("la bitácora cambia con la acción y no con la búsqueda por texto", () => {
    const todas = queryKeys.panel.bitacora({ accion: "Todas" });
    const acceso = queryKeys.panel.bitacora({ accion: "Acceso" });
    expect(acceso).not.toEqual(todas);
    expect(queryKeys.panel.bitacora({ accion: "Todas" })).toEqual(todas);
    // la clave solo guarda la acción; el texto de búsqueda no tiene lugar en ella
    expect(todas.at(-1)).toEqual({ accion: "Todas" });
  });

  it("recursos y bitácora comparten el prefijo del panel para invalidarse juntos", () => {
    expect(queryKeys.panel.recursos().slice(0, 1)).toEqual(queryKeys.panel.all);
    expect(queryKeys.panel.bitacora({ accion: "Todas" }).slice(0, 1)).toEqual(queryKeys.panel.all);
  });

  it("el modo demostración usa claves aparte que no caen bajo panel.all", () => {
    const real = queryKeys.panel.recursos();
    const demo = queryKeys.panel.recursos({ preview: true });
    expect(demo[0]).toBe("preview");
    expect(demo).not.toEqual(real);
    expect(demo.slice(0, 1)).not.toEqual(queryKeys.panel.all);
    expect(queryKeys.panel.bitacora({ accion: "Todas" }, { preview: true })[0]).toBe("preview");
  });
});
