export type MapSize = { width: number; height: number };

export type MapSizePreset = MapSize & {
  id: string;
  label: string;
  group: "Pantalla" | "Papel";
};

export const MAP_SIZE_MIN = 240;
export const MAP_SIZE_MAX = 4096;
export const DEFAULT_MAP_SIZE: MapSize = { width: 900, height: 600 };

export const MAP_SIZE_PRESETS: readonly MapSizePreset[] = [
  {
    id: "screen-3-2",
    label: "3:2 · 900 × 600 px",
    group: "Pantalla",
    width: 900,
    height: 600,
  },
  {
    id: "screen-16-9",
    label: "16:9 · 1280 × 720 px",
    group: "Pantalla",
    width: 1280,
    height: 720,
  },
  {
    id: "screen-4-3",
    label: "4:3 · 1200 × 900 px",
    group: "Pantalla",
    width: 1200,
    height: 900,
  },
  {
    id: "screen-1-1",
    label: "1:1 · 1080 × 1080 px",
    group: "Pantalla",
    width: 1080,
    height: 1080,
  },
  {
    id: "a4-landscape",
    label: "A4 horizontal · 1123 × 794 px",
    group: "Papel",
    width: 1123,
    height: 794,
  },
  {
    id: "a4-portrait",
    label: "A4 vertical · 794 × 1123 px",
    group: "Papel",
    width: 794,
    height: 1123,
  },
  {
    id: "letter-landscape",
    label: "Carta horizontal · 1100 × 850 px",
    group: "Papel",
    width: 1100,
    height: 850,
  },
  {
    id: "letter-portrait",
    label: "Carta vertical · 850 × 1100 px",
    group: "Papel",
    width: 850,
    height: 1100,
  },
] as const;

export function isValidMapDimension(value: number) {
  return (
    Number.isInteger(value) &&
    value >= MAP_SIZE_MIN &&
    value <= MAP_SIZE_MAX
  );
}

export function isValidMapSize(size: MapSize) {
  return isValidMapDimension(size.width) && isValidMapDimension(size.height);
}

export function findMapSizePreset(width: number, height: number) {
  return MAP_SIZE_PRESETS.find(
    (preset) => preset.width === width && preset.height === height
  );
}

export function normalizeMapSize(size?: Partial<MapSize> | null): MapSize {
  const width = Number(size?.width);
  const height = Number(size?.height);
  return isValidMapDimension(width) && isValidMapDimension(height)
    ? { width, height }
    : { ...DEFAULT_MAP_SIZE };
}
