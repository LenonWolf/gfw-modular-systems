const administradores = ["administradores"] as const;
const mapas = ["mapas"] as const;
const areas = ["areas"] as const;

export const queryKeys = {
  administradores: {
    all: administradores,
    list: () => [...administradores, "list"] as const,
    detail: (id: string) =>
      [...administradores, "detail", id] as const,
  },
  mapas: {
    all: mapas,
    list: (pagina = 1, owner?: string) =>
      [...mapas, "list", { pagina, ...(owner ? { owner } : {}) }] as const,
    detail: (id: string) => [...mapas, "detail", id] as const,
  },
  areas: {
    all: areas,
    list: (mapaId: string) => [...areas, "list", mapaId] as const,
    detail: (mapaId: string, areaId: string) =>
      [...areas, "detail", mapaId, areaId] as const,
  },
} as const;
