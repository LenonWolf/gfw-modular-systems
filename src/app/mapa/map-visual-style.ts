export const MAP_PALETTE = {
  mint: "#A4F4CF",
  sage: "#A9C2B6",
  green: "#688F7D",
  forest: "#315C48",
  deep: "#113323",
  errorSurface: "#FEE2E2",
  errorBorder: "#B91C1C",
} as const;

export const DOOR_STYLE = {
  accent: MAP_PALETTE.mint,
  halo: MAP_PALETTE.deep,
  invalidAccent: MAP_PALETTE.errorBorder,
  invalidHalo: MAP_PALETTE.errorSurface,
  barWidth: 6,
  barHaloExtra: 5,
  arcWidth: 2,
  arcHaloWidth: 6,
  leafWidth: 3,
  leafHaloWidth: 6,
  hingeRadius: 3.5,
  hingeStrokeWidth: 2,
  ghostBarWidth: 10,
  ghostEmphasizedBarWidth: 12,
  ghostArcWidth: 3,
  ghostArcHaloWidth: 7,
  emphasizedBarWidth: 8,
  emphasizedLeafWidth: 4,
  emphasizedLeafHaloWidth: 8,
  emphasizedHingeRadius: 4.5,
} as const;

export const LABEL_STYLE = {
  fill: "rgba(164, 244, 207, 0.94)",
  stroke: MAP_PALETTE.forest,
  strokeWidth: 1,
  radius: 6,
  text: MAP_PALETTE.deep,
  lineHeight: 1.2,
} as const;
