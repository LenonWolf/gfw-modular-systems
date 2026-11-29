import type { Point } from "./geometry";
import { COMPASS_STYLE } from "./map-visual-style";

export type CompassTick = {
  start: Point;
  end: Point;
  major: boolean;
};

const polar = (angle: number, radius: number): Point => ({
  x: COMPASS_STYLE.centerX + Math.cos(angle) * radius,
  y: COMPASS_STYLE.centerY + Math.sin(angle) * radius,
});

export const getCompassTicks = (): CompassTick[] =>
  Array.from({ length: 8 }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI) / 4;
    const major = index % 2 === 0;
    return {
      start: polar(
        angle,
        major ? COMPASS_STYLE.ringRadius : COMPASS_STYLE.ringRadius + 2
      ),
      end: polar(angle, COMPASS_STYLE.radius - 2),
      major,
    };
  });

export const getCompassNorthPoints = (): Point[] => [
  { x: COMPASS_STYLE.centerX, y: COMPASS_STYLE.centerY - 20 },
  { x: COMPASS_STYLE.centerX + 6, y: COMPASS_STYLE.centerY + 2 },
  { x: COMPASS_STYLE.centerX, y: COMPASS_STYLE.centerY - 3 },
  { x: COMPASS_STYLE.centerX - 6, y: COMPASS_STYLE.centerY + 2 },
];

export const getCompassSouthLine = (): [Point, Point] => [
  { x: COMPASS_STYLE.centerX, y: COMPASS_STYLE.centerY - 3 },
  { x: COMPASS_STYLE.centerX, y: COMPASS_STYLE.centerY + 18 },
];

export const getCompassLabelPosition = (): Point => ({
  x: COMPASS_STYLE.centerX,
  y: COMPASS_STYLE.centerY - 26,
});
