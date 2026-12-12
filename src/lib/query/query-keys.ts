const administradores = ["administradores"] as const;
const mapas = ["mapas"] as const;
const areas = ["areas"] as const;
const panel = ["panel"] as const;
const preview = ["preview"] as const;
const invitaciones = ["invitaciones"] as const;

// el modo demostración usa su propia rama de claves: nunca comparte caché
// ni se invalida junto con los datos reales de la empresa
type ModoPanel = { preview?: boolean };
const basePanel = ({ preview: esPreview = false }: ModoPanel = {}) =>
  esPreview ? ([...preview, ...panel] as const) : panel;

export const queryKeys = {
  invitaciones: {
    all: invitaciones,
    verificacion: (token: string) => [...invitaciones, "verificacion", token] as const,
  },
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
  panel: {
    all: panel,
    recursos: (modo?: ModoPanel) => [...basePanel(modo), "recursos"] as const,
    // solo los filtros que cambian la respuesta del servidor forman parte de la clave;
    // la búsqueda por texto se aplica en el cliente sobre lo ya cargado
    bitacora: ({ accion }: { accion: string }, modo?: ModoPanel) =>
      [...basePanel(modo), "bitacora", { accion }] as const,
  },
} as const;
